import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { AchievementShareModal, BattleVictoryShareData } from './achievement-share-modal';
import type { Achievement } from '@/types';

describe('AchievementShareModal Component', () => {
  const mockAchievement: Achievement = {
    id: 'ach_1',
    title: 'CodePulse Champion',
    description: 'Ranked in the top 1% global leaderboards',
    xpReward: 500,
    icon: '🏆',
    category: 'battles',
    rarity: 'legendary',
    isUnlocked: true,
    progress: 100,
    target: 100,
    unlockedAt: new Date().toISOString(),
  };

  it('renders achievement details and opengraph preview', () => {
    render(
      <AchievementShareModal
        isOpen={true}
        onClose={vi.fn()}
        achievement={mockAchievement}
      />
    );

    expect(screen.getByRole('heading', { name: /CodePulse Champion/i })).toBeInTheDocument();
    expect(screen.getByText('Ranked in the top 1% global leaderboards', { selector: 'p[data-slot="dialog-description"]' })).toBeInTheDocument();
    const previewCard = screen.getByTestId('opengraph-preview-card');
    expect(previewCard).toBeInTheDocument();
    expect(within(previewCard).getByTestId('opengraph-preview-title')).toHaveTextContent('CodePulse Champion');
    expect(screen.getByText('codepulse.dev')).toBeInTheDocument();
  });

  it('renders battle victory details when victory prop is provided', () => {
    const mockVictory: BattleVictoryShareData = {
      battleId: 'battle_999',
      opponentName: 'CodeNinja42',
      challengeTitle: 'Dynamic Graph Shortest Path',
      xpEarned: 250,
      eloChange: 35,
    };

    render(
      <AchievementShareModal
        isOpen={true}
        onClose={vi.fn()}
        victory={mockVictory}
      />
    );

    expect(screen.getByRole('heading', { name: /Victory Over CodeNinja42/i })).toBeInTheDocument();
    expect(screen.getAllByText(/\+35 ELO/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/\+250 XP Reward/i)).toBeInTheDocument();
    expect(screen.getByTestId('opengraph-preview-card')).toBeInTheDocument();
  });

  it('triggers clipboard copy when copy button is pressed', async () => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve()),
      },
    });

    render(
      <AchievementShareModal
        isOpen={true}
        onClose={vi.fn()}
        achievement={mockAchievement}
      />
    );

    const copyBtn = screen.getByRole('button', { name: /copy link/i });
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });
});
