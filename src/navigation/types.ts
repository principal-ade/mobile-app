import type { NavigatorScreenParams } from '@react-navigation/native';

// Stack params for Trails tab
export type TrailsStackParamList = {
  TrailsHome: undefined;
  TrailDetail: {
    /** UUID resolved from the inbox / recently-visited list. */
    trailId: string;
  };
  RepoFileCity: {
    owner: string;
    name: string;
    fullName: string;
  };
  RepoReadme: {
    owner: string;
    name: string;
    fullName: string;
  };
  TourFileCity: {
    owner: string;
    name: string;
    fullName: string;
    forkOwner: string;
    forkRepo: string;
    tourPath: string;
  };
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
  Organization: {
    orgLogin: string;
  };
  CommitDetail: {
    commit: {
      repoOwner: string;
      repoName: string;
      sha: string;
      message: string;
      author: string;
      authorLogin: string | null;
      authorEmail: string;
      authorAvatarUrl: string | null;
      date: string;
      additions?: number;
      deletions?: number;
      filesChanged?: number;
    };
    fullName: string;
  };
};

// Stack params for Recently Visited tab — mirrors the Trails (Inbox) stack
// since both list trails and push the same downstream screens.
export type RecentStackParamList = {
  RecentHome: undefined;
  TrailDetail: {
    /** UUID resolved from the recently-visited list. */
    trailId: string;
  };
  RepoFileCity: {
    owner: string;
    name: string;
    fullName: string;
  };
  RepoReadme: {
    owner: string;
    name: string;
    fullName: string;
  };
  TourFileCity: {
    owner: string;
    name: string;
    fullName: string;
    forkOwner: string;
    forkRepo: string;
    tourPath: string;
  };
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
  Organization: {
    orgLogin: string;
  };
  CommitDetail: {
    commit: {
      repoOwner: string;
      repoName: string;
      sha: string;
      message: string;
      author: string;
      authorLogin: string | null;
      authorEmail: string;
      authorAvatarUrl: string | null;
      date: string;
      additions?: number;
      deletions?: number;
      filesChanged?: number;
    };
    fullName: string;
  };
};

// Shared downstream routes reachable from repo/profile screens. Retains the
// legacy `FeedStackParamList` name; the watch/feed surfaces it once described
// have been removed, leaving only the common navigation targets.
export type FeedStackParamList = {
  SavedCards: undefined;
  RepoFileCity: {
    owner: string;
    name: string;
    fullName: string;
  };
  RepoReadme: {
    owner: string;
    name: string;
    fullName: string;
  };
  TourFileCity: {
    owner: string;
    name: string;
    fullName: string;
    forkOwner: string;
    forkRepo: string;
    tourPath: string;
  };
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
  Organization: {
    orgLogin: string;
  };
  CommitDetail: {
    commit: {
      repoOwner: string;
      repoName: string;
      sha: string;
      message: string;
      author: string;
      authorLogin: string | null;
      authorEmail: string;
      authorAvatarUrl: string | null;
      date: string;
      additions?: number;
      deletions?: number;
      filesChanged?: number;
    };
    fullName: string;
  };
};

// Stack params for Paste tab
export type PasteStackParamList = {
  PasteHome: undefined;
  TrailDetail: {
    /** UUID extracted from a /trail/<id> clipboard URL. */
    trailId: string;
  };
  TopicDetail: {
    /** UUID extracted from a /topic/<id> clipboard URL. */
    topicId: string;
  };
  RepoFileCity: {
    owner: string;
    name: string;
    fullName: string;
  };
  RepoReadme: {
    owner: string;
    name: string;
    fullName: string;
  };
  TourFileCity: {
    owner: string;
    name: string;
    fullName: string;
    forkOwner: string;
    forkRepo: string;
    tourPath: string;
  };
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
  Organization: {
    orgLogin: string;
  };
  CommitDetail: {
    commit: {
      repoOwner: string;
      repoName: string;
      sha: string;
      message: string;
      author: string;
      authorLogin: string | null;
      authorEmail: string;
      authorAvatarUrl: string | null;
      date: string;
      additions?: number;
      deletions?: number;
      filesChanged?: number;
    };
    fullName: string;
  };
};

// Stack params for Bookmarked tab
export type BookmarksStackParamList = {
  BookmarksHome: undefined;
  TrailDetail: {
    /** UUID from the bookmarked-trails list. */
    trailId: string;
  };
  TopicDetail: {
    /** UUID from the bookmarked-topics list. */
    topicId: string;
  };
  RepoFileCity: {
    owner: string;
    name: string;
    fullName: string;
  };
  RepoReadme: {
    owner: string;
    name: string;
    fullName: string;
  };
  TourFileCity: {
    owner: string;
    name: string;
    fullName: string;
    forkOwner: string;
    forkRepo: string;
    tourPath: string;
  };
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
  CommitDetail: {
    commit: {
      repoOwner: string;
      repoName: string;
      sha: string;
      message: string;
      author: string;
      authorLogin: string | null;
      authorEmail: string;
      authorAvatarUrl: string | null;
      date: string;
      additions?: number;
      deletions?: number;
      filesChanged?: number;
    };
    fullName: string;
  };
};

// Stack params for About tab
export type AboutStackParamList = {
  AboutHome: undefined;
  RepositoryList: undefined;
  Document: {
    owner: string;
    repo: string;
    path: string;
    fileName: string;
  };
  SavedCards: undefined;
  UserProfile: {
    username: string;
    isOrganization?: boolean;
    isBot?: boolean;
  };
};

export type MainTabParamList = {
  // Sign-in-first mode only. The thread is on the root stack so it covers the tab bar.
  Chat: undefined;
  Trails: NavigatorScreenParams<TrailsStackParamList>;
  Recent: NavigatorScreenParams<RecentStackParamList>;
  Paste: NavigatorScreenParams<PasteStackParamList>;
  Bookmarks: NavigatorScreenParams<BookmarksStackParamList>;
  About: NavigatorScreenParams<AboutStackParamList>;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  EmailVerification: {
    state: string;
    email: string;
  };
  // Logged-out stack — shown by AppNavigator when there's no authenticated
  // account. The app is built around the signed-in experience; these are
  // the only screens an unauthenticated user can reach.
  Welcome: undefined;
  // One conversation with a Bot. Without `conversationId` the conversation is
  // created by the first message.
  ChatThread: {
    agentId: string;
    botName: string;
    botDescription?: string;
    conversationId?: string;
  };
  // The account screen, opened over the chat when the app has no tabs.
  Account: undefined;
  LearnTrails: undefined;
  SampleTrail: undefined;
  MakeTrail: undefined;
};
