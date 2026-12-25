export type Role = 'CLIENT' | 'FREELANCER' | 'ADMIN';
export type ProjectCurrency = 'USD' | 'INR';
export type ProjectStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ProposalStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
export type Availability = 'AVAILABLE' | 'OPEN_TO_OFFERS' | 'NOT_AVAILABLE';
export type NotificationType =
  | 'PROPOSAL_RECEIVED'
  | 'PROPOSAL_ACCEPTED'
  | 'PROPOSAL_REJECTED'
  | 'PROJECT_COMPLETED'
  | 'PROJECT_CANCELLED'
  | 'MESSAGE_RECEIVED'
  | 'SYSTEM';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  createdAt: string;
}

export interface Skill {
  id: string;
  name: string;
  slug: string;
}

export interface ProjectCard {
  id: string;
  title: string;
  description: string;
  category: string;
  budgetMinCents: number;
  budgetMaxCents: number;
  currency: string;
  deadline: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  proposalCount: number;
  client: {
    id: string;
    name: string;
    avatarUrl: string | null;
    companyName: string | null;
  };
  skills: Skill[];
  assignedFreelancer: { id: string; name: string; avatarUrl: string | null } | null;
}

export interface MyProposalSummary {
  id: string;
  status: ProposalStatus;
  bidAmountCents: number;
  estimatedDays: number;
  createdAt: string;
}

export interface ProjectDetail extends ProjectCard {
  myProposal: MyProposalSummary | null;
}

export interface Proposal {
  id: string;
  projectId: string;
  status: ProposalStatus;
  coverLetter: string;
  bidAmountCents: number;
  estimatedDays: number;
  createdAt: string;
  updatedAt: string;
  freelancer: {
    id: string;
    name: string;
    headline: string | null;
    avatarUrl: string | null;
    title: string | null;
    hourlyRateCents: number | null;
    experienceYears: number | null;
    skills: Skill[];
  };
  project: {
    id: string;
    title: string;
    status: ProjectStatus;
    budgetMinCents: number;
    budgetMaxCents: number;
    currency: string;
    createdAt: string;
  };
}

export interface SelfProfile extends User {
  clientProfile: {
    companyName: string | null;
    industry: string | null;
    website: string | null;
  } | null;
  freelancerProfile: {
    title: string | null;
    hourlyRateCents: number | null;
    availability: Availability;
    experienceYears: number | null;
    portfolioUrl: string | null;
    skills: Skill[];
  } | null;
}

export interface PublicFreelancer {
  id: string;
  name: string;
  role: Role;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  createdAt: string;
  title: string | null;
  hourlyRateCents: number | null;
  availability: Availability | null;
  experienceYears: number | null;
  portfolioUrl: string | null;
  skills: Skill[];
  stats: {
    completedProjects: number;
    activeProjects: number;
    memberSince: string;
  };
}

export interface PublicClient {
  id: string;
  name: string;
  role: Role;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  createdAt: string;
  companyName: string | null;
  industry: string | null;
  website: string | null;
  stats: {
    openProjects: number;
    completedProjects: number;
  };
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  projectId: string | null;
  readAt: string | null;
  createdAt: string;
  read: boolean;
}

export interface ClientOverview {
  role: 'CLIENT';
  counts: {
    openProjects: number;
    inProgressProjects: number;
    completedProjects: number;
    proposalsReceived: number;
  };
  recentProjects: ProjectCard[];
}

export interface FreelancerOverview {
  role: 'FREELANCER';
  counts: {
    pendingProposals: number;
    acceptedProposals: number;
    activeProjects: number;
    openProjects: number;
  };
  profileCompleteness: number;
  missingProfileFields: string[];
  recommendedProjects: ProjectCard[];
  recentProposals: Proposal[];
}

export interface AdminOverview {
  counts: {
    users: number;
    freelancers: number;
    clients: number;
    suspendedUsers: number;
    openProjects: number;
    inProgressProjects: number;
    completedProjects: number;
    proposals: number;
  };
  recentUsers: AdminUser[];
  recentProjects: ProjectCard[];
}

export type Overview = ClientOverview | FreelancerOverview;

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isSuspended: boolean;
  headline: string | null;
  location: string | null;
  createdAt: string;
  projectCount: number;
  proposalCount: number;
}

export interface AiStatus {
  mode: 'provider' | 'local';
  providerConfigured: boolean;
  model: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview: {
    role: 'USER' | 'ASSISTANT';
    content: string;
    createdAt: string;
  } | null;
}

export interface AiMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  mode?: 'LOCAL' | 'PROVIDER' | null;
  createdAt: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AiMessage[];
}

export interface ProfileDraft {
  headline: string;
  bio: string;
}

export interface ProjectBriefDraft {
  title: string;
  description: string;
  suggestedSkills: string[];
}

export interface ProposalDraft {
  coverLetter: string;
  suggestedBidCents: number;
  suggestedDays: number;
}

export interface Stats {
  openProjects: number;
  freelancers: number;
  clients: number;
  completedProjects: number;
}

export interface ProjectListResponse {
  projects: ProjectCard[];
  pagination: Pagination;
}

export interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}

export interface ConversationsResponse {
  conversations: ConversationSummary[];
}

export interface AdminUsersResponse {
  users: AdminUser[];
  pagination: Pagination;
}

export interface AdminProjectsResponse {
  projects: ProjectCard[];
  pagination: Pagination;
}

export interface ClientProfileResponse {
  profile: PublicClient;
  openProjects: ProjectCard[];
}

export interface ConversationResponse {
  conversation: ConversationDetail;
}

export interface CreateConversationResponse {
  conversation: {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
  };
}

export interface SendMessageResponse {
  userMessage: AiMessage;
  assistantMessage: AiMessage;
  mode: 'local' | 'provider';
  conversation: { id: string; title: string; updatedAt: string };
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface ProjectPayment {
  id: string;
  projectId: string;
  proposalId: string;
  clientId: string;
  freelancerId: string;
  amountMinor: number;
  currency: ProjectCurrency;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RazorpayOrderPayload {
  paymentId: string;
  orderId: string;
  amount: number;
  currency: ProjectCurrency;
  keyId: string;
}

export interface ChatParticipant {
  id: string;
  name: string;
  role: Role;
  avatarUrl: string | null;
  headline: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  sentAt: string;
  readAt: string | null;
}

export interface ProjectConversationSummary {
  id: string;
  proposalId: string;
  createdAt: string;
  updatedAt: string;
  canSend: boolean;
  proposal: {
    id: string;
    status: ProposalStatus;
    bidAmountCents: number;
    estimatedDays: number;
  };
  project: {
    id: string;
    title: string;
    status: ProjectStatus;
    currency: ProjectCurrency;
  };
  otherParty: ChatParticipant;
  unreadCount: number;
  lastMessage: {
    id: string;
    text: string;
    senderId: string;
    sentAt: string;
    readAt: string | null;
  } | null;
}

export interface ChatConversationsResponse {
  conversations: ProjectConversationSummary[];
  totalUnreadCount: number;
}

export interface ChatMessagesResponse {
  conversation: ProjectConversationSummary;
  messages: ChatMessage[];
}
