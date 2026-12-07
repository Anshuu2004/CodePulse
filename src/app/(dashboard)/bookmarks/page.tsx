'use client';

import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Tag,
  Trash2,
  Edit3,
  Users,
  GitFork,
  Plus,
  Check,
  X,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCurrentUser } from '@/hooks/api/use-auth';
import {
  useBookmarksQuery,
  useCreateBookmarkMutation,
  useDeleteBookmarkMutation,
  useUpdateBookmarkNotesMutation,
  type BookmarkTargetType,
} from '@/hooks/api/use-bookmarks';

export default function BookmarksPage() {
  const [activeTab, setActiveTab] = useState<BookmarkTargetType>('DEVELOPER');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTargetId, setNewTargetId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const { data: currentUser } = useCurrentUser();
  const userId = currentUser?.id || 'user_default';

  const {
    data: bookmarks = [],
    isLoading,
    isError,
    refetch,
  } = useBookmarksQuery(userId, selectedTag);

  const createMutation = useCreateBookmarkMutation(userId);
  const updateNotesMutation = useUpdateBookmarkNotesMutation(userId);
  const deleteMutation = useDeleteBookmarkMutation(userId);

  const allTags = useMemo(
    () => Array.from(new Set(bookmarks.flatMap((b) => b.tags))),
    [bookmarks],
  );

  const filteredBookmarks = useMemo(
    () =>
      bookmarks.filter((b) => {
        if (b.targetType !== activeTab) return false;
        if (selectedTag && !b.tags.includes(selectedTag)) return false;
        return true;
      }),
    [bookmarks, activeTab, selectedTag],
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTarget = newTargetId.trim();
    const cleanTitle = newTitle.trim() || cleanTarget;
    if (!cleanTarget) {
      toast.error('Please enter a GitHub username or repository slug.');
      return;
    }

    const parsedTags = newTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    createMutation.mutate(
      {
        userId,
        targetType: activeTab,
        targetId: cleanTarget,
        title: cleanTitle,
        tags: parsedTags,
        notes: newNotes.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(`Saved ${cleanTarget} to bookmarks`);
          setNewTargetId('');
          setNewTitle('');
          setNewTags('');
          setNewNotes('');
          setShowAddForm(false);
        },
        onError: () => {
          toast.error('Failed to save bookmark to backend.');
        },
      },
    );
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success('Bookmark removed'),
      onError: () => toast.error('Failed to delete bookmark'),
    });
  };

  const startEditingNote = (id: string, existingNotes?: string) => {
    setEditingNoteId(id);
    setNoteDraft(existingNotes || '');
  };

  const saveNote = (id: string) => {
    updateNotesMutation.mutate(
      { id, notes: noteDraft.trim() },
      {
        onSuccess: () => {
          toast.success('Bookmark note updated');
          setEditingNoteId(null);
        },
        onError: () => toast.error('Failed to update bookmark note'),
      },
    );
  };

  return (
    <div
      data-testid="bookmarks-page-container"
      className="container mx-auto py-8 px-4 max-w-5xl space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground flex items-center gap-3">
            <Bookmark className="h-8 w-8 text-primary" />
            Saved Bookmarks & Collections
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Curate your network of mentor engineers, battle rivals, and inspirational open-source repositories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tab switchers */}
          <div className="flex items-center gap-2 bg-secondary p-1 rounded-xl">
            <button
              type="button"
              data-testid="tab-developers"
              onClick={() => setActiveTab('DEVELOPER')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'DEVELOPER'
                  ? 'bg-background text-foreground shadow'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Developers
            </button>
            <button
              type="button"
              data-testid="tab-repositories"
              onClick={() => setActiveTab('REPOSITORY')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'REPOSITORY'
                  ? 'bg-background text-foreground shadow'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" /> Repositories
            </button>
          </div>

          <button
            type="button"
            data-testid="toggle-add-bookmark-btn"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Bookmark
          </button>
        </div>
      </div>

      {/* Add Bookmark Form */}
      {showAddForm && (
        <form
          data-testid="add-bookmark-form"
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-border bg-card p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              data-testid="bookmark-target-input"
              value={newTargetId}
              onChange={(e) => setNewTargetId(e.target.value)}
              placeholder={
                activeTab === 'DEVELOPER'
                  ? 'GitHub username (e.g. gaearon)'
                  : 'Repository slug (e.g. vercel/next.js)'
              }
              className="px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground font-mono"
            />
            <input
              type="text"
              data-testid="bookmark-title-input"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Display title"
              className="px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              data-testid="bookmark-tags-input"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="Tags (comma-separated, e.g. mentor, typescript)"
              className="px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground font-mono"
            />
            <input
              type="text"
              data-testid="bookmark-notes-input"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional note"
              className="px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="submit-bookmark-btn"
              disabled={createMutation.isPending}
              className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Bookmark'}
            </button>
          </div>
        </form>
      )}

      {/* Tag Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mr-1">
          <Tag className="w-3.5 h-3.5" /> Tags:
        </span>
        <button
          type="button"
          onClick={() => setSelectedTag(null)}
          className={`px-2.5 py-1 rounded-full text-xs font-mono font-medium transition cursor-pointer ${
            selectedTag === null
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          All
        </button>
        {allTags.map((tag) => (
          <button
            type="button"
            key={tag}
            onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
            className={`px-2.5 py-1 rounded-full text-xs font-mono font-medium transition cursor-pointer ${
              selectedTag === tag
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            #{tag}
          </button>
        ))}
      </div>

      {/* Bookmarks Content */}
      {isLoading ? (
        <div
          data-testid="bookmarks-loading-state"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-36 rounded-xl border border-border bg-card/50 animate-pulse p-5"
            />
          ))}
        </div>
      ) : isError ? (
        <div
          data-testid="bookmarks-error-state"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Failed to load bookmarks from backend API.</span>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-100 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      ) : filteredBookmarks.length === 0 ? (
        <div
          data-testid="bookmarks-empty-state"
          className="rounded-xl border border-border bg-card/60 p-8 text-center space-y-2"
        >
          <p className="text-sm font-semibold text-foreground">
            No {activeTab === 'DEVELOPER' ? 'developer' : 'repository'} bookmarks yet
          </p>
          <p className="text-xs text-muted-foreground">
            Use &ldquo;Add Bookmark&rdquo; to save profiles or repositories across sessions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBookmarks.map((bm) => (
            <div
              key={bm.id}
              data-testid={`bookmark-card-${bm.id}`}
              className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-sm hover:border-primary/40 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {bm.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bm.avatarUrl}
                        alt={bm.title}
                        className="w-12 h-12 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full border border-border bg-primary/15 text-primary font-bold flex items-center justify-center text-sm uppercase">
                        {bm.title.slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <h4 className="font-bold text-foreground text-sm">{bm.title}</h4>
                      <span className="text-xs font-mono text-muted-foreground">
                        @{bm.targetId}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit note for ${bm.title}`}
                      data-testid={`edit-bookmark-note-${bm.id}`}
                      onClick={() => startEditingNote(bm.id, bm.notes)}
                      className="text-muted-foreground hover:text-primary p-1 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete bookmark ${bm.title}`}
                      data-testid={`delete-bookmark-btn-${bm.id}`}
                      onClick={() => handleDelete(bm.id)}
                      className="text-muted-foreground hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {editingNoteId === bm.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="text"
                      data-testid={`note-editor-input-${bm.id}`}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-background border border-border text-foreground"
                    />
                    <button
                      type="button"
                      data-testid={`save-note-btn-${bm.id}`}
                      onClick={() => saveNote(bm.id)}
                      className="p-1.5 rounded-lg bg-primary text-primary-foreground cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      className="p-1.5 rounded-lg bg-muted text-muted-foreground cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  bm.notes && (
                    <div className="mt-3 p-3 rounded-lg bg-background/50 border border-border/60 text-xs text-muted-foreground flex items-start gap-2">
                      <Edit3 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <span>{bm.notes}</span>
                    </div>
                  )
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/40">
                {bm.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-mono"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
