import { NewsItem, TrendItem } from '../types';

export const BASE_TRENDS: TrendItem[] = [
  { id: 't1', category: 'Tech', hashtag: '#ReactNative', postCount: 1240 },
  { id: 't2', category: 'AI', hashtag: '#AI', postCount: 3820 },
  { id: 't3', category: 'Coding', hashtag: '#WebDev', postCount: 940 },
  { id: 't4', category: 'College', hashtag: '#CodingLife', postCount: 615 },
  { id: 't5', category: 'Backend', hashtag: '#NodeJS', postCount: 488 },
];

export const TODAY_NEWS: NewsItem[] = [
  {
    id: 'n1',
    category: 'Tech',
    title: 'New free AI models are making student side projects way easier to build',
    timeAgo: '2h ago',
    postCount: '14.2K posts',
  },
  {
    id: 'n2',
    category: 'Mobile Dev',
    title: 'Expo Go updates make testing React Native apps on Android faster',
    timeAgo: '4h ago',
    postCount: '8.7K posts',
  },
  {
    id: 'n3',
    category: 'Campus',
    title: 'Weekend hackathon registrations open across engineering colleges',
    timeAgo: '6h ago',
    postCount: '2.1K posts',
  },
];