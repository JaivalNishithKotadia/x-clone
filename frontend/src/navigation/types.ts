import { NavigatorScreenParams } from '@react-navigation/native';

// Screens available before logging in
export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
};

// The 4 required App Track bottom tabs
export type MainTabParamList = {
  Home: undefined;
  Search: { initialQuery?: string } | undefined;
  Notifications: undefined;
  Profile: undefined;
};

// Screens available after logging in and finishing onboarding
export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  PostThread: { postId: string };
  UserProfile: { handle: string };
  Bookmarks: undefined;
};