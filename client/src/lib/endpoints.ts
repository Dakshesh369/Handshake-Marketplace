import { API_BASE, api } from './api';
import type {
  AdminOverview,
  AdminProjectsResponse,
  AdminUsersResponse,
  AiStatus,
  ChatConversationsResponse,
  ChatMessage,
  ChatMessagesResponse,
  ClientOverview,
  ClientProfileResponse,
  ConversationsResponse,
  ConversationSummary,
  CreateConversationResponse,
  FreelancerOverview,
  NotificationItem,
  NotificationsResponse,
  Pagination,
  ProfileDraft,
  ProjectBriefDraft,
  ProjectCard,
  ProjectConversationSummary,
  ProjectDetail,
  ProjectListResponse,
  ProjectPayment,
  Proposal,
  ProposalDraft,
  PublicFreelancer,
  RazorpayOrderPayload,
  SelfProfile,
  SendMessageResponse,
  Skill,
  Stats,
  User,
} from './types';

export interface ProjectListParams {
  q?: string;
  category?: string;
  skills?: string[];
  budgetMinCents?: number;
  budgetMaxCents?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
}

function projectQuery(params: ProjectListParams): string {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.category) search.set('category', params.category);
  if (params.skills && params.skills.length > 0) search.set('skills', params.skills.join(','));
  if (params.budgetMinCents !== undefined) search.set('budgetMinCents', String(params.budgetMinCents));
  if (params.budgetMaxCents !== undefined) search.set('budgetMaxCents', String(params.budgetMaxCents));
  if (params.sort) search.set('sort', params.sort);
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const authApi = {
  me: () => api.get<{ user: User }>('/auth/me', { silentAuth: true }),
  login: (input: { email: string; password: string }) =>
    api.post<{ user: User }>('/auth/login', input, { silentAuth: true }),
  register: (input: {
    name: string;
    email: string;
    password: string;
    role: 'CLIENT' | 'FREELANCER';
  }) => api.post<{ user: User }>('/auth/register', input, { silentAuth: true }),
  logout: () => api.post<void>('/auth/logout'),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    api.patch<void>('/auth/password', input),
};

export const publicApi = {
  stats: () => api.get<{ stats: Stats }>('/stats'),
  skills: () => api.get<{ skills: Skill[] }>('/skills'),
  freelancer: (userId: string) => api.get<{ profile: PublicFreelancer }>(`/freelancers/${userId}`),
  client: (userId: string) => api.get<ClientProfileResponse>(`/clients/${userId}`),
};

export const projectsApi = {
  list: (params: ProjectListParams = {}) =>
    api.get<ProjectListResponse>(`/projects${projectQuery(params)}`),
  get: (projectId: string) => api.get<{ project: ProjectDetail }>(`/projects/${projectId}`),
  create: (input: unknown) => api.post<{ project: ProjectDetail }>('/projects', input),
  update: (projectId: string, input: unknown) =>
    api.patch<{ project: ProjectDetail }>(`/projects/${projectId}`, input),
  cancel: (projectId: string) =>
    api.post<{ project: ProjectDetail }>(`/projects/${projectId}/cancel`),
  complete: (projectId: string) =>
    api.post<{ project: ProjectDetail }>(`/projects/${projectId}/complete`),
  proposals: (projectId: string) =>
    api.get<{ proposals: Proposal[] }>(`/projects/${projectId}/proposals`),
  submitProposal: (projectId: string, input: unknown) =>
    api.post<{ proposal: Proposal }>(`/projects/${projectId}/proposals`, input),
};

export const proposalsApi = {
  accept: (proposalId: string) =>
    api.patch<{ proposal: Proposal }>(`/proposals/${proposalId}/accept`),
  reject: (proposalId: string) =>
    api.patch<{ proposal: Proposal }>(`/proposals/${proposalId}/reject`),
  withdraw: (proposalId: string) =>
    api.patch<{ proposal: Proposal }>(`/proposals/${proposalId}/withdraw`),
};

export const paymentsApi = {
  getForProject: (projectId: string) =>
    api.get<{ payment: ProjectPayment | null }>(`/payments/project/${projectId}`),
  createOrder: (projectId: string) =>
    api.post<RazorpayOrderPayload>('/payments/create-order', { projectId }),
  verify: (input: {
    paymentId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => api.post<{ payment: ProjectPayment }>('/payments/verify', input),
};

export const usersApi = {
  overview: () => api.get<{ overview: ClientOverview | FreelancerOverview }>('/users/overview'),
  profile: () => api.get<{ profile: SelfProfile }>('/users/profile'),
  updateProfile: (input: unknown) => api.put<{ profile: SelfProfile }>('/users/profile', input),
  myProjects: () => api.get<{ projects: ProjectCard[] }>('/users/projects'),
  myProposals: () => api.get<{ proposals: Proposal[] }>('/users/proposals'),
  notifications: (limit = 20) =>
    api.get<NotificationsResponse>(`/notifications?limit=${limit}`),
};

export const notificationsApi = {
  list: (limit = 20) => api.get<NotificationsResponse>(`/notifications?limit=${limit}`),
  pushPublicKey: () => api.get<{ publicKey: string }>('/notifications/push/public-key'),
  savePushSubscription: (subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }) => api.post<void>('/notifications/push/subscriptions', subscription),
  removePushSubscription: (endpoint: string) =>
    api.post<void>('/notifications/push/unsubscribe', { endpoint }),
  subscribe: (
    onNotification: () => void,
    handlers?: {
      onChatMessage?: (payload: { conversationId: string; proposalId: string; senderId: string }) => void;
      onChatRead?: (payload: { conversationId: string; readerId: string }) => void;
    },
  ) => {
    const source = new EventSource(`${API_BASE}/notifications/stream`, {
      withCredentials: true,
    });
    source.addEventListener('notification', onNotification);
    if (handlers?.onChatMessage) {
      source.addEventListener('chat_message', (event) => {
        try {
          handlers.onChatMessage?.(JSON.parse((event as MessageEvent<string>).data));
        } catch {
          // Ignore malformed SSE payload
        }
      });
    }
    if (handlers?.onChatRead) {
      source.addEventListener('chat_read', (event) => {
        try {
          handlers.onChatRead?.(JSON.parse((event as MessageEvent<string>).data));
        } catch {
          // Ignore malformed SSE payload
        }
      });
    }
    return source;
  },
  markRead: (notificationId: string) =>
    api.patch<void>(`/notifications/${notificationId}/read`),
  markAllRead: () => api.post<void>('/notifications/read-all'),
};

export const chatApi = {
  conversations: () => api.get<ChatConversationsResponse>('/chat/conversations'),
  openForProposal: (proposalId: string) =>
    api.post<{ conversation: ProjectConversationSummary }>(
      `/chat/proposals/${proposalId}/conversation`,
    ),
  messages: (conversationId: string) =>
    api.get<ChatMessagesResponse>(`/chat/conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, text: string) =>
    api.post<{ message: ChatMessage }>(`/chat/conversations/${conversationId}/messages`, {
      text,
    }),
  markRead: (conversationId: string) =>
    api.post<{ markedCount: number; readAt: string }>(
      `/chat/conversations/${conversationId}/read`,
    ),
};

export const adminApi = {
  overview: () => api.get<{ overview: AdminOverview }>('/admin/overview'),
  users: (params: {
    q?: string;
    role?: string;
    suspended?: 'true' | 'false';
    page?: number;
    pageSize?: number;
  }) => {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set('q', params.q.trim());
    if (params.role) search.set('role', params.role);
    if (params.suspended) search.set('suspended', params.suspended);
    search.set('page', String(params.page ?? 1));
    search.set('pageSize', String(params.pageSize ?? 20));
    return api.get<AdminUsersResponse>(`/admin/users?${search.toString()}`);
  },
  projects: (params: { q?: string; status?: string; page?: number; pageSize?: number }) => {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set('q', params.q.trim());
    if (params.status) search.set('status', params.status);
    search.set('page', String(params.page ?? 1));
    search.set('pageSize', String(params.pageSize ?? 20));
    return api.get<AdminProjectsResponse>(`/admin/projects?${search.toString()}`);
  },
  setSuspension: (userId: string, suspended: boolean) =>
    api.patch<{ user: import('./types').AdminUser }>(`/admin/users/${userId}/suspension`, {
      suspended,
    }),
};

export interface AiDraftResponse<T> {
  draft: T;
  mode: 'provider' | 'local';
}

export const aiApi = {
  status: () => api.get<AiStatus>('/ai/status'),
  conversations: () => api.get<ConversationsResponse>('/ai/conversations'),
  createConversation: (title?: string) =>
    api.post<CreateConversationResponse>('/ai/conversations', title ? { title } : {}),
  conversation: (conversationId: string) =>
    api.get<{ conversation: import('./types').ConversationDetail }>(
      `/ai/conversations/${conversationId}`,
    ),
  deleteConversation: (conversationId: string) =>
    api.delete<void>(`/ai/conversations/${conversationId}`),
  sendMessage: (conversationId: string, content: string) =>
    api.post<SendMessageResponse>(`/ai/conversations/${conversationId}/messages`, { content }),
  profileDraft: (highlights?: string) =>
    api.post<AiDraftResponse<ProfileDraft>>('/ai/drafts/profile', {
      ...(highlights ? { highlights } : {}),
    }),
  projectBriefDraft: (input: {
    notes: string;
    title?: string;
    category?: string;
    skills?: string[];
  }) => api.post<AiDraftResponse<ProjectBriefDraft>>('/ai/drafts/project-brief', input),
  proposalDraft: (projectId: string, highlights?: string) =>
    api.post<AiDraftResponse<ProposalDraft>>('/ai/drafts/proposal', {
      projectId,
      ...(highlights ? { highlights } : {}),
    }),
};

export type { NotificationItem, Pagination, Proposal, ConversationSummary };
