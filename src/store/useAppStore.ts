import { create } from 'zustand';

export enum Section {
  ENTRANCE  = 0,
  MANIFESTO = 1,
  IDENTITY  = 2,
  GALLERY   = 3,
  PROJECT   = 4,
  ABOUT     = 5,
  CONTACT   = 6,
}

export type ProjectDetail = {
  id: string;
  title: string;
  subtitle: string;
  year: string;
  description: string;
  tags: string[];
  color: string;
};

interface AppState {
  section: Section;
  setSection: (s: Section) => void;
  activeProject: ProjectDetail | null;
  setActiveProject: (p: ProjectDetail | null) => void;
  curtainOpen: boolean;
  setCurtainOpen: (v: boolean) => void;
  entered: boolean;
  setEntered: (v: boolean) => void;
  transitioning: boolean;
  setTransitioning: (v: boolean) => void;
  exploringDune: boolean;
  setExploringDune: (v: boolean) => void;
  duneProgress: number;
  setDuneProgress: (v: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  section: Section.ENTRANCE,
  setSection: (section) => set({ section }),
  activeProject: null,
  setActiveProject: (activeProject) => set({ activeProject }),
  curtainOpen: false,
  setCurtainOpen: (curtainOpen) => set({ curtainOpen }),
  entered: false,
  setEntered: (entered) => set({ entered }),
  transitioning: false,
  setTransitioning: (transitioning) => set({ transitioning }),
  exploringDune: false,
  setExploringDune: (exploringDune) => set({ exploringDune }),
  duneProgress: 0,
  setDuneProgress: (duneProgress) => set({ duneProgress }),
}));
