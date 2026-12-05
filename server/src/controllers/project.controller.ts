import type { Request, Response } from 'express';
import { bodyOf, paramsOf, queryOf } from '../middleware/validate.js';
import {
  cancelProject,
  completeProject,
  createProject,
  getProjectDetail,
  listProjects,
  updateProject,
} from '../services/project.service.js';
import { listProjectProposals, submitProposal } from '../services/proposal.service.js';
import type {
  CreateProjectInput,
  ProjectListQuery,
  UpdateProjectInput,
} from '../validators/project.schemas.js';
import type { CreateProposalInput } from '../validators/proposal.schemas.js';

export async function listProjectsHandler(req: Request, res: Response): Promise<void> {
  const result = await listProjects(queryOf<ProjectListQuery>(req));
  res.status(200).json(result);
}

export async function getProjectHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const project = await getProjectDetail(projectId, req.user);
  res.status(200).json({ project });
}

export async function createProjectHandler(req: Request, res: Response): Promise<void> {
  const project = await createProject(req.user!, bodyOf<CreateProjectInput>(req));
  res.status(201).json({ project });
}

export async function updateProjectHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const project = await updateProject(req.user!, projectId, bodyOf<UpdateProjectInput>(req));
  res.status(200).json({ project });
}

export async function cancelProjectHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const project = await cancelProject(req.user!, projectId);
  res.status(200).json({ project });
}

export async function completeProjectHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const project = await completeProject(req.user!, projectId);
  res.status(200).json({ project });
}

export async function submitProposalHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const proposal = await submitProposal(req.user!, projectId, bodyOf<CreateProposalInput>(req));
  res.status(201).json({ proposal });
}

export async function listProjectProposalsHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const proposals = await listProjectProposals(req.user!, projectId);
  res.status(200).json({ proposals });
}
