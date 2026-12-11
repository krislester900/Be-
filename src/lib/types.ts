export type WorkMode = 'presentiel' | 'hybride' | 'teletravail';
export type ContractType = 'CDI' | 'CDD' | 'Stage' | 'Alternance' | 'Freelance';

export interface Experience {
  id: string;
  title: string;
  company: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  description: string;
}
export interface Education {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  description: string;
}
export interface Profile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  headline: string;
  targetRole: string;
  targetSalary: number; // net mensuel souhaité
  workMode: WorkMode;
  availability: string;
  diploma: string;
  bacYear: string;
  specialties: string;
  grades: string;
  qualities: string;
  interests: string;
  skills: string[];
  languages: string[];
  about: string;
  avatarUrl: string; // data URL compressée (ou '' = initiales)
  avatarColor: string; // couleur de fond des initiales (personnalisation)
  // budget
  transportMonthly: number;
  housingMonthly: number;
  foodMonthly: number;
  otherMonthly: number;
  dependents: number;
  savingsGoal: number;
  experiences: Experience[];
  education: Education[];
}

export interface Goal {
  id: string;
  title: string;
  category: 'emploi' | 'orientation' | 'competences' | 'budget';
  status: 'todo' | 'doing' | 'done';
  due: string;
}

export interface Application {
  id: string;
  role: string;
  company: string;
  city: string;
  salary: number;
  status: 'à postuler' | 'envoyée' | 'entretien' | 'offre' | 'refus';
  date: string;
  note: string;
}

export interface CVStyle {
  template: 'moderne' | 'classique' | 'compact';
  accent: string;
}
