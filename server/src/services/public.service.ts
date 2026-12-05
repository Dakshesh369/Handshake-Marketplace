import { prisma } from '../config/prisma.js';

export async function getPublicStats() {
  const [openProjects, freelancers, clients, completedProjects] = await Promise.all([
    prisma.project.count({ where: { status: 'OPEN' } }),
    prisma.user.count({ where: { role: 'FREELANCER', isSuspended: false } }),
    prisma.user.count({ where: { role: 'CLIENT', isSuspended: false } }),
    prisma.project.count({ where: { status: 'COMPLETED' } }),
  ]);

  return { openProjects, freelancers, clients, completedProjects };
}

export async function listSkills() {
  return prisma.skill.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { name: 'asc' },
  });
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await prisma.user.count({ take: 1 });
    return true;
  } catch {
    return false;
  }
}
