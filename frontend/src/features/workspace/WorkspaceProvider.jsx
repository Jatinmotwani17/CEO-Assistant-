"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useState,
} from "react";
import { getContactByKey, getMailThreads, getSourceById, getTasks } from "@/services";
import { SourceLinkProvider } from "@/components/ui/SourceLinkContext";
import { EvidenceDrawer } from "@/components/ui/EvidenceDrawer";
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

function createInitialState() {
  const threads = getMailThreads();
  const tasks = getTasks();
  const replyStates = {};
  for (const thread of threads) {
    replyStates[thread.id] = {
      status: "draft",
      text: thread.suggestedReply ?? "",
    };
  }
  return { threads, tasks, replyStates };
}

function reducer(state, action) {
  switch (action.type) {
    case "edit-reply": {
      return {
        ...state,
        replyStates: {
          ...state.replyStates,
          [action.threadId]: { status: "draft", text: action.text },
        },
      };
    }
    case "approve-reply": {
      const previous = state.replyStates[action.threadId] ?? { text: "" };
      return {
        ...state,
        replyStates: {
          ...state.replyStates,
          [action.threadId]: { ...previous, status: "approved-demo" },
        },
      };
    }
    case "create-task": {
      return { ...state, tasks: [...state.tasks, action.task] };
    }
    case "set-task-status": {
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.task_id === action.taskId
            ? { ...task, status: action.status }
            : task,
        ),
      };
    }
    default:
      return state;
  }
}

export function WorkspaceProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);
  const [evidenceSourceId, setEvidenceSourceId] = useState(null);

  const openEvidence = useCallback((sourceId) => {
    if (sourceId) setEvidenceSourceId(sourceId);
  }, []);

  const resolveSourceLink = useCallback(
    (sourceId) => {
      const target = resolveSourceTarget(sourceId, {
        lookup: getSourceById,
        tasks: state.tasks,
      });
      if (!target || target.type === "missing") return null;
      if (target.type === "href") {
        return {
          href: target.href,
          onClick: null,
        };
      }
      if (target.type === "drawer") {
        return {
          onClick: () => setEvidenceSourceId(target.sourceId),
        };
      }
      return null;
    },
    [state.tasks],
  );

  const editReply = useCallback((threadId, text) => {
    dispatch({ type: "edit-reply", threadId, text });
  }, []);

  const approveReply = useCallback((threadId) => {
    dispatch({ type: "approve-reply", threadId });
  }, []);

  const setTaskStatus = useCallback((taskId, status) => {
    dispatch({ type: "set-task-status", taskId, status });
  }, []);

  const nextTaskId = useCallback(() => {
    const existing = new Set(state.tasks.map((task) => task.task_id));
    let n = 101;
    while (existing.has(`TK${n}`)) n += 1;
    return `TK${n}`;
  }, [state.tasks]);

  const createTaskFromEmail = useCallback(
    (thread, email, overrides = {}) => {
      const taskId = nextTaskId();
      const ownerKey = overrides.ownerKey ?? thread.ownerId ?? "vikram";
      const owner = getContactByKey(ownerKey)?.name ?? overrides.owner ?? thread.ownerId;
      const relatedIds = Array.from(
        new Set([...(email.relatedIds ?? []), email.email_id]),
      );
      const task = {
        task_id: taskId,
        title: (overrides.title ?? email.subject ?? "Follow up email").trim(),
        owner,
        ownerKey,
        dueDate: overrides.dueDate ?? thread.dueDate ?? DEMO_TODAY,
        status: "not_started",
        priority: overrides.priority ?? thread.priority ?? "medium",
        category: "Mail follow-up",
        summary: `Created from ${email.email_id}: ${email.subject}`,
        sourceIds: [email.email_id],
        relatedIds,
        blockers: [],
        dependsOn: [],
        nextStep: "Follow up the action requested in the source email.",
        createdFrom: { type: "email", id: email.email_id, threadId: thread.threadId },
        demo: true,
        access: "business",
      };
      dispatch({ type: "create-task", task });
      return task;
    },
    [nextTaskId],
  );

  const value = useMemo(() => {
    const taskById = new Map(state.tasks.map((task) => [task.task_id, task]));
    const mpcbDone = taskById.get("TK002")?.status === "done";
    const steelDone = taskById.get("TK005")?.status === "done";

    const threads = state.threads.map((thread) => {
      const replyState =
        state.replyStates[thread.id] ?? { status: "draft", text: "" };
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
    };
  }, [state, editReply, approveReply, setTaskStatus, createTaskFromEmail, openEvidence]);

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
