import { TrainingSession, Technique, UserProfile, GameStats } from '@/types';

export const mockUser: UserProfile = {
  id: '1',
  name: 'Alex Silva',
  beltRank: 'purple',
  stripes: 2,
  academy: 'Gracie Academy',
  startDate: '2021-03-15',
  avatarUrl: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?w=200&h=200&fit=crop&crop=face',
};

export const mockSessions: TrainingSession[] = [
  {
    id: '1',
    date: '2026-01-22',
    type: 'gi',
    intensity: 8,
    duration: 90,
    notes: 'Great sparring session, worked on guard retention',
    partners: ['Marcus', 'Jake'],
    subsGiven: 3,
    subsCaught: 1,
  },
  {
    id: '2',
    date: '2026-01-21',
    type: 'no-gi',
    intensity: 7,
    duration: 75,
    notes: 'Focused on leg locks',
    partners: ['Sarah'],
    subsGiven: 2,
    subsCaught: 2,
  },
  {
    id: '3',
    date: '2026-01-19',
    type: 'gi',
    intensity: 9,
    duration: 120,
    notes: 'Competition prep',
    partners: ['Marcus', 'Tyler', 'Jake'],
    subsGiven: 5,
    subsCaught: 3,
  },
  {
    id: '4',
    date: '2026-01-18',
    type: 'no-gi',
    intensity: 6,
    duration: 60,
    notes: 'Light drilling day',
    partners: ['Sarah'],
    subsGiven: 0,
    subsCaught: 0,
  },
  {
    id: '5',
    date: '2026-01-15',
    type: 'gi',
    intensity: 8,
    duration: 90,
    partners: ['Marcus'],
    subsGiven: 4,
    subsCaught: 2,
  },
  {
    id: '6',
    date: '2026-01-14',
    type: 'gi',
    intensity: 7,
    duration: 75,
    partners: ['Jake', 'Tyler'],
    subsGiven: 2,
    subsCaught: 1,
  },
  {
    id: '7',
    date: '2026-01-12',
    type: 'no-gi',
    intensity: 9,
    duration: 100,
    partners: ['Marcus', 'Sarah'],
    subsGiven: 3,
    subsCaught: 2,
  },
  {
    id: '8',
    date: '2026-01-10',
    type: 'gi',
    intensity: 6,
    duration: 60,
    partners: ['Jake'],
    subsGiven: 1,
    subsCaught: 0,
  },
];

export const mockTechniques: Technique[] = [
  {
    id: '1',
    name: 'Triangle Choke',
    category: 'submission',
    level: 'intermediate',
    dateAdded: '2025-06-10',
    resourceUrl: 'https://youtube.com/watch?v=example1',
    notes: 'Key detail: angle off 90 degrees',
    isFavorite: true,
  },
  {
    id: '2',
    name: 'Knee Slice Pass',
    category: 'passing',
    level: 'intermediate',
    dateAdded: '2025-07-22',
    resourceUrl: 'https://youtube.com/watch?v=example2',
    notes: 'Control the far hip',
    isFavorite: true,
  },
  {
    id: '3',
    name: 'Collar Drag Takedown',
    category: 'takedown',
    level: 'beginner',
    dateAdded: '2025-08-05',
    resourceUrl: 'https://youtube.com/watch?v=example3',
    isFavorite: false,
  },
  {
    id: '4',
    name: 'Hip Escape',
    category: 'escape',
    level: 'beginner',
    dateAdded: '2025-04-18',
    resourceUrl: 'https://youtube.com/watch?v=example4',
    notes: 'Foundation movement',
    isFavorite: false,
  },
  {
    id: '5',
    name: 'Scissor Sweep',
    category: 'sweep',
    level: 'beginner',
    dateAdded: '2025-05-12',
    resourceUrl: 'https://youtube.com/watch?v=example5',
    isFavorite: true,
  },
  {
    id: '6',
    name: 'Closed Guard Retention',
    category: 'guard',
    level: 'beginner',
    dateAdded: '2025-09-01',
    resourceUrl: 'https://youtube.com/watch?v=example6',
    isFavorite: false,
  },
  {
    id: '7',
    name: 'Armbar from Guard',
    category: 'submission',
    level: 'pro',
    dateAdded: '2025-03-20',
    resourceUrl: 'https://youtube.com/watch?v=example7',
    notes: 'Hip up, squeeze knees',
    isFavorite: true,
  },
  {
    id: '8',
    name: 'Toreando Pass',
    category: 'passing',
    level: 'pro',
    dateAdded: '2025-10-15',
    resourceUrl: 'https://youtube.com/watch?v=example8',
    isFavorite: false,
  },
];

export const calculateGameStats = (techniques: Technique[]): GameStats => {
  const stats: GameStats = {
    guard: 0,
    passing: 0,
    submission: 0,
    takedown: 0,
    escape: 0,
    sweep: 0,
  };

  techniques.forEach((tech) => {
    stats[tech.category]++;
  });

  return stats;
};

export const partners = ['Marcus', 'Jake', 'Sarah', 'Tyler', 'Emma', 'Chris'];

export const getTrainingDays = (sessions: TrainingSession[]): Record<string, number> => {
  const days: Record<string, number> = {};
  sessions.forEach((session) => {
    if (days[session.date]) {
      days[session.date] += session.intensity;
    } else {
      days[session.date] = session.intensity;
    }
  });
  return days;
};
