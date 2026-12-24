import type {
  ApiErrorBody,
  ApiErrorCode,
  CheckoutRequest,
  CheckoutResponse,
  CreateSessionRequest,
  GenerateQuestionRequest,
  GenerateQuestionResponse,
  GradeRequest,
  GradeResponse,
  LibraryResponse,
  MeResponse,
  OkResponse,
  QuestionListQuery,
  QuestionListResponse,
  QuestionResponse,
  SessionResponse,
  StudyPackRequest,
  StudyPackResponse,
  UpdateEssayRequest,
  UpdateProfileRequest,
  UpdateSessionRequest,
  UpdateStudyPackRequest,
} from "@/lib/contracts/api";

/** OWNER: Lead. The only place in the browser that calls our own API. */

export class ApiError extends Error {
  readonly code: ApiErrorCode | "network";
  readonly status: number;
  readonly retryable: boolean;
  readonly resetAt?: string;
  readonly detail?: ApiErrorBody["error"];

  constructor(init: {
    code: ApiErrorCode | "network";
    message: string;
    status: number;
    retryable: boolean;
    detail?: ApiErrorBody["error"];
  }) {
    super(init.message);
    this.name = "ApiError";
    this.code = init.code;
    this.status = init.status;
    this.retryable = init.retryable;
    this.detail = init.detail;
    this.resetAt = init.detail?.resetAt;
  }
}

const OFFLINE_MESSAGE =
  "We couldn't reach JurisForge. Check your connection and try again. Your work is saved on this device.";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError({ code: "network", message: OFFLINE_MESSAGE, status: 0, retryable: true });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (response.ok && payload !== null) return payload as T;

  const detail = (payload as ApiErrorBody | null)?.error;
  throw new ApiError({
    code: detail?.code ?? "internal",
    message: detail?.message ?? "Something went wrong on our side. Please try again.",
    status: response.status,
    retryable: detail?.retryable ?? response.status >= 500,
    detail,
  });
}

const send = <T>(method: string, path: string, body?: unknown, signal?: AbortSignal) =>
  request<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

const id = encodeURIComponent;

export const api = {
  me: () => request<MeResponse>("/api/me"),
  updateMe: (body: UpdateProfileRequest) => send<MeResponse>("PATCH", "/api/me", body),
  library: () => request<LibraryResponse>("/api/me/library"),

  grade: (body: GradeRequest, signal?: AbortSignal) =>
    send<GradeResponse>("POST", "/api/exam/grade", body, signal),
  generateQuestion: (body: GenerateQuestionRequest, signal?: AbortSignal) =>
    send<GenerateQuestionResponse>("POST", "/api/exam/generate", body, signal),
  generateStudyPack: (body: StudyPackRequest, signal?: AbortSignal) =>
    send<StudyPackResponse>("POST", "/api/practice-lab/generate", body, signal),

  questions: (query: QuestionListQuery = {}, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== "") params.set(key, String(value));
    });
    const suffix = params.size ? `?${params}` : "";
    return request<QuestionListResponse>(`/api/questions${suffix}`, { signal });
  },
  question: (questionId: string) =>
    request<QuestionResponse>(`/api/questions/${id(questionId)}`),

  createSession: (body: CreateSessionRequest) =>
    send<SessionResponse>("POST", "/api/sessions", body),
  updateSession: (sessionId: string, body: UpdateSessionRequest) =>
    send<SessionResponse>("PATCH", `/api/sessions/${id(sessionId)}`, body),

  updateEssay: (essayId: string, body: UpdateEssayRequest) =>
    send<OkResponse>("PATCH", `/api/essays/${id(essayId)}`, body),
  deleteEssay: (essayId: string) => send<OkResponse>("DELETE", `/api/essays/${id(essayId)}`),

  updateStudyPack: (packId: string, body: UpdateStudyPackRequest) =>
    send<OkResponse>("PATCH", `/api/study-packs/${id(packId)}`, body),
  deleteStudyPack: (packId: string) =>
    send<OkResponse>("DELETE", `/api/study-packs/${id(packId)}`),

  checkout: (body: CheckoutRequest) =>
    send<CheckoutResponse>("POST", "/api/billing/paymongo/checkout", body),
  deleteAccount: () => send<OkResponse>("DELETE", "/api/account", { confirm: "DELETE" }),
};
