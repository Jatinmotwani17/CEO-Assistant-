"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  approveReplyRequest,
  cacheMailThread,
  cacheTask,
  createTaskRequest,
  getMailThreads,
  getSourceById,
  getTasks,
  hydrateWorkspaceData,
  logoutSession,
  resetWorkspaceCache,
  saveReplyText,
  setUnauthorizedHandler,
  updateTaskStatusRequest,
} from "@/services";
import { SourceLinkProvider } from "@/components/ui/SourceLinkContext";
import { EvidenceDrawer } from "@/components/ui/EvidenceDrawer";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { useToast } from "@/components/ui/Toast";
import { resolveSourceTarget } from "@/lib/sourceTargets";
import { DEMO_TODAY } from "@/lib/constants";

const WorkspaceContext = createContext(null);

export const HARTMANN_THREAD_ID = "T-HARTMANN-PRICE";

const DECISION_ORDER = {
  "T-HARTMANN-PRICE": 0,
  "T-STEEL": 1,
  "T-MPCB": 2,
};

export function isHartmannThread(thread) {
  return Boolean(thread && thread.threadId === HARTMANN_THREAD_ID);
}

function emptyWorkspace() {
  return { threads: [], tasks: [], replyStates: {} };
}

function hydrateState() {
  const threads = getMailThreads();
  const tasks = getTasks();
  const replyStates = {};
  for (const thread of threads) {
    replyStates[thread.id] = thread.replyState
      ? { status: thread.replyState.status, text: thread.replyState.text }
      : { status: "draft", text: thread.suggestedReply ?? "" };
  }
  return { threads, tasks, replyStates };
}

export function WorkspaceProvider({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const isLogin = pathname === "/login" || pathname?.startsWith("/login/");
  const [authStatus, setAuthStatus] = useState("loading");
  const [authError, setAuthError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState(emptyWorkspace);
  const [evidenceSourceId, setEvidenceSourceId] = useState(null);
  const stateRef = useRef(state);
  const replyChainRef = useRef(Promise.resolve());

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const queueReplyWrite = useCallback((work) => {
    const next = replyChainRef.current.catch(() => {}).then(work);
    replyChainRef.current = next.catch(() => {});
    return next;
  }, []);

  useEffect(() => {
    if (isLogin) return undefined;
    let cancelled = false;
    hydrateWorkspaceData()
      .then(() => {
        if (cancelled) return;
        setState(hydrateState());
        setAuthStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.status === 401) {
          resetWorkspaceCache();
          setState(emptyWorkspace());
          setAuthStatus("login");
          router.replace("/login");
        } else {
          setAuthError(error);
          setAuthStatus("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isLogin, reloadKey, router]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      resetWorkspaceCache();
      setState(emptyWorkspace());
      setAuthStatus("login");
      if (!isLogin) router.replace("/login?expired=1");
    });
    return () => setUnauthorizedHandler(null);
  }, [isLogin, router]);

  const openEvidence = useCallback((sourceId) => {
    if (sourceId) setEvidenceSourceId(sourceId);
  }, []);

  const resolveSourceLink = useCallback(
    (sourceId) => {
      const target = resolveSourceTarget(sourceId, {
        lookup: getSourceById,
        tasks: stateRef.current.tasks,
      });
      if (!target || target.type === "missing") return null;
      if (target.type === "href") return { href: target.href, onClick: null };
      if (target.type === "drawer") {
        return { onClick: () => setEvidenceSourceId(target.sourceId) };
      }
      return null;
    },
    [],
  );

  const editReply = useCallback(
    (threadId, text) => {
      const previous = stateRef.current.replyStates[threadId] ?? {
        status: "draft",
        text: "",
      };
      setState((current) => ({
        ...current,
        replyStates: {
          ...current.replyStates,
          [threadId]: { status: "draft", text },
        },
      }));
      queueReplyWrite(async () => {
        try {
          const response = await saveReplyText(threadId, text);
          const thread = response.thread;
          cacheMailThread(thread);
          setState((current) => {
            const local = current.replyStates[threadId];
            if (!local || local.text !== text || local.status !== "draft") {
              return current;
            }
            return {
              ...current,
              replyStates: {
                ...current.replyStates,
                [threadId]: thread.replyState ?? { status: "draft", text },
              },
            };
          });
        } catch (error) {
          if (error.status !== 401) {
            setState((current) => {
              const local = current.replyStates[threadId];
              if (!local || local.text !== text) return current;
              return {
                ...current,
                replyStates: {
                  ...current.replyStates,
                  [threadId]: previous,
                },
              };
            });
            toast({
              tone: "error",
              title: "Reply not saved",
              description: error.message,
            });
          }
        }
      });
    },
    [queueReplyWrite, toast],
  );

  const approveReply = useCallback(
    (threadId) =>
      queueReplyWrite(async () => {
        const current = stateRef.current.replyStates[threadId];
        const text = current?.text ?? "";
        try {
          await saveReplyText(threadId, text);
          const response = await approveReplyRequest(threadId);
          const thread = response.thread;
          cacheMailThread(thread);
          setState((prev) => ({
            ...prev,
            replyStates: {
              ...prev.replyStates,
              [threadId]: thread.replyState ?? { status: "approved-demo", text },
            },
          }));
          return true;
        } catch (error) {
          if (error.status !== 401) {
            toast({
              tone: "error",
              title: "Reply not approved",
              description: error.message,
            });
          }
          return false;
        }
      }),
    [queueReplyWrite, toast],
  );

  const setTaskStatus = useCallback(
    async (taskId, status) => {
      const previous = stateRef.current.tasks.find((task) => task.task_id === taskId);
      if (!previous) return false;
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.task_id === taskId ? { ...task, status } : task,
        ),
      }));
      try {
        const response = await updateTaskStatusRequest(taskId, status);
        cacheTask(response.task);
        setState((current) => ({
          ...current,
          tasks: current.tasks.map((task) =>
            task.task_id === taskId ? response.task : task,
          ),
        }));
        return true;
      } catch (error) {
        setState((current) => ({
          ...current,
          tasks: current.tasks.map((task) =>
            task.task_id === taskId ? previous : task,
          ),
        }));
        if (error.status !== 401) {
          toast({
            tone: "error",
            title: `${taskId} not updated`,
            description: error.message,
          });
        }
        return false;
      }
    },
    [toast],
  );

  const createTaskFromEmail = useCallback(
    async (thread, email, overrides = {}) => {
      const payload = {
        email_id: email.email_id,
        thread_id: thread.threadId,
      };
      if (overrides.title !== undefined) payload.title = overrides.title;
      if (overrides.ownerKey !== undefined) payload.owner_key = overrides.ownerKey;
      if (overrides.dueDate !== undefined) payload.due_date = overrides.dueDate;
      if (overrides.priority !== undefined) payload.priority = overrides.priority;
      try {
        const response = await createTaskRequest(payload);
        const task = response.task;
        cacheTask(task);
        setState((current) => ({
          ...current,
          tasks: [...current.tasks, task],
        }));
        return task;
      } catch (error) {
        if (error.status !== 401) {
          toast({
            tone: "error",
            title: "Task not created",
            description: error.message,
          });
        }
        return null;
      }
    },
    [toast],
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } catch (error) {
      if (error.status !== 401) {
        toast({
          tone: "error",
          title: "Sign out failed",
          description: error.message,
        });
        return false;
      }
    }
    setState(emptyWorkspace());
    setAuthStatus("login");
    setEvidenceSourceId(null);
    router.replace("/login");
    return true;
  }, [router, toast]);

  const value = useMemo(() => {
    const taskById = new Map(state.tasks.map((task) => [task.task_id, task]));
    const mpcbDone = taskById.get("TK002")?.status === "done";
    const steelDone = taskById.get("TK005")?.status === "done";

    const threads = state.threads.map((thread) => {
      const replyState =
        state.replyStates[thread.id] ?? {
          status: "draft",
          text: thread.suggestedReply ?? "",
        };
      const clearedByReply =
        isHartmannThread(thread) && replyState.status === "approved-demo";
      const clearedByTask =
        (thread.threadId === "T-MPCB" && mpcbDone) ||
        (thread.threadId === "T-STEEL" && steelDone);
      const decisionClearedBy = clearedByReply
        ? "reply"
        : clearedByTask
          ? "task"
          : null;
      return {
        ...thread,
        replyState,
        decisionCleared: Boolean(decisionClearedBy),
        decisionClearedBy,
      };
    });

    const decisionThreads = threads
      .filter((thread) => thread.needsCeoDecision)
      .sort(
        (a, b) =>
          (DECISION_ORDER[a.threadId] ?? 99) - (DECISION_ORDER[b.threadId] ?? 99) ||
          a.id.localeCompare(b.id),
      );
    const pendingDecisions = decisionThreads.filter(
      (thread) => !thread.decisionCleared,
    );
    const approvedDecisions = decisionThreads.filter(
      (thread) => thread.decisionCleared,
    );
    const tasksBadgeCount = state.tasks.filter(
      (task) => task.status !== "done" && task.dueDate <= DEMO_TODAY,
    ).length;

    return {
      threads,
      tasks: state.tasks,
      replyStates: state.replyStates,
      pendingDecisions,
      approvedDecisions,
      mailBadgeCount: pendingDecisions.length,
      tasksBadgeCount,
      editReply,
      approveReply,
      setTaskStatus,
      createTaskFromEmail,
      openEvidence,
      logout,
    };
  }, [
    state,
    editReply,
    approveReply,
    setTaskStatus,
    createTaskFromEmail,
    openEvidence,
    logout,
  ]);

  if (isLogin) return <>{children}</>;

  if (authStatus === "loading" || authStatus === "login") {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas p-6">
        <div className="w-full max-w-md rounded-panel border border-line bg-surface p-5">
          <LoadingState variant="panel" rows={3} label="Loading workspace" />
        </div>
      </div>
    );
  }

  if (authStatus === "error") {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Could not load workspace"
            description={authError?.message || "The backend did not respond."}
            onRetry={() => {
              setAuthError(null);
              setAuthStatus("loading");
              setReloadKey((key) => key + 1);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <WorkspaceContext.Provider value={value}>
      <SourceLinkProvider resolve={resolveSourceLink}>
        {children}
        <EvidenceDrawer
          sourceId={evidenceSourceId}
          onClose={() => setEvidenceSourceId(null)}
        />
      </SourceLinkProvider>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return context;
}
