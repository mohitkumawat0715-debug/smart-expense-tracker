import { Category } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from '../schemas/category.schema';

export async function listCategories(
  userId: string,
  query: ListCategoriesQuery
): Promise<Category[]> {
  return prisma.category.findMany({
    where: {
      OR: [{ userId }, { userId: null, isDefault: true }],
      ...(query.type ? { type: query.type } : {}),
    },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  });
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput
): Promise<Category> {
  return prisma.category.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      color: input.color,
      icon: input.icon,
      isDefault: false,
    },
  });
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: UpdateCategoryInput
): Promise<Category> {
  const existing = await prisma.category.findUnique({
    where: { id: categoryId },
  });

  if (!existing) {
    throw new AppError('Category not found', 404);
  }

  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You can only update your own custom categories', 403);
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
    },
  });
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  const existing = await prisma.category.findUnique({
    where: { id: categoryId },
  });

  if (!existing) {
    throw new AppError('Category not found', 404);
  }

  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You can only delete your own custom categories', 403);
  }

  const transactionCount = await prisma.transaction.count({
    where: { categoryId },
  });

  if (transactionCount > 0) {
    throw new AppError(
      'Cannot delete category because transactions exist for this category',
      400
    );
  }

  await prisma.category.delete({
    where: { id: categoryId },
  });
}
