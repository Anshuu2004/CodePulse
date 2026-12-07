import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BookmarksController } from './bookmarks.controller';
import { BookmarksService } from './bookmarks.service';

describe('BookmarksController & BookmarksService', () => {
  let service: BookmarksService;
  let controller: BookmarksController;

  beforeEach(() => {
    BookmarksService.resetForTests();
    service = new BookmarksService({} as never);
    controller = new BookmarksController(service);
  });

  it('starts empty and supports full create, tag filter, notes update, and delete', async () => {
    expect(await controller.getBookmarks('usr_1')).toEqual([]);

    const created = await controller.createBookmark({
      userId: 'usr_1',
      targetType: 'REPOSITORY',
      targetId: 'nestjs/nest',
      title: 'NestJS Framework',
      tags: ['TypeScript', 'Backend'],
      notes: 'Clean modular DI design',
    });

    expect(created.id).toMatch(/^bm_/);
    expect(created.tags).toEqual(['TypeScript', 'Backend']);

    const byTag = await controller.getBookmarks('usr_1', 'typescript');
    expect(byTag).toHaveLength(1);
    expect(byTag[0].targetId).toBe('nestjs/nest');

    const updated = await controller.updateNotes(created.id, 'Updated architecture note');
    expect(updated.notes).toBe('Updated architecture note');

    const deleted = await controller.deleteBookmark(created.id);
    expect(deleted).toEqual({ success: true });
    expect(await controller.getBookmarks('usr_1')).toEqual([]);
  });

  it('rejects duplicate bookmarks and unsafe avatar URLs', async () => {
    await controller.createBookmark({
      userId: 'usr_1',
      targetType: 'DEVELOPER',
      targetId: 'gaearon',
      title: 'Dan Abramov',
    });

    await expect(
      controller.createBookmark({
        userId: 'usr_1',
        targetType: 'DEVELOPER',
        targetId: 'gaearon',
        title: 'Dan Abramov',
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      controller.createBookmark({
        userId: 'usr_1',
        targetType: 'DEVELOPER',
        targetId: 'unsafe_user',
        title: 'Unsafe User',
        avatarUrl: 'javascript:alert(1)',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(controller.deleteBookmark('missing')).rejects.toThrow(NotFoundException);
  });
});
