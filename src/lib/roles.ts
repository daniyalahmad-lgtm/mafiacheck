import type { Role, Team } from '../types/game';

export interface RoleDefinition {
  role: Role;
  title: string;
  team: Team;
  description: string;
  winCondition: string;
  color: string;
  icon: string;
  revealSfx: 'citizen' | 'mafia' | 'doctor' | 'sheriff' | 'don';
}

export const ROLE_DEFINITIONS: Record<Role, RoleDefinition> = {
  citizen: {
    role: 'citizen',
    title: 'Citizen',
    team: 'citizens',
    description: 'Read the table, expose the Syndicate, and guide the vote.',
    winCondition: 'Purge every Mafia operative from the city.',
    color: 'from-sky-400 to-cyan-200',
    icon: 'shield-user',
    revealSfx: 'citizen',
  },
  mafia: {
    role: 'mafia',
    title: 'Mafia',
    team: 'mafia',
    description: 'Operate in shadows and eliminate key threats each night.',
    winCondition: 'Seize control by matching or outnumbering non-Mafia survivors.',
    color: 'from-red-700 to-orange-500',
    icon: 'skull',
    revealSfx: 'mafia',
  },
  doctor: {
    role: 'doctor',
    title: 'Doctor',
    team: 'citizens',
    description: 'Stabilize one target each night and deny an execution.',
    winCondition: 'Keep the town alive long enough to expose the Mafia.',
    color: 'from-emerald-500 to-teal-300',
    icon: 'heart-pulse',
    revealSfx: 'doctor',
  },
  sheriff: {
    role: 'sheriff',
    title: 'Sheriff',
    team: 'citizens',
    description: 'Investigate one suspect each night for Mafia affiliation.',
    winCondition: 'Convert private intel into precise public pressure.',
    color: 'from-amber-500 to-yellow-300',
    icon: 'search',
    revealSfx: 'sheriff',
  },
  don: {
    role: 'don',
    title: 'Don',
    team: 'mafia',
    description: 'Probe one player each night to identify the Sheriff.',
    winCondition: 'Shield Mafia leadership and secure total control.',
    color: 'from-fuchsia-600 to-rose-500',
    icon: 'crown',
    revealSfx: 'don',
  },
};

