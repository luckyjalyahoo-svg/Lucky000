export type UrgencyLevel = 'routine' | 'monitor' | 'prompt' | 'urgent';

export type NegativeSeverity = 'watch' | 'moderate' | 'high';

export type RecommendationCategory =
  | 'Immediate Care'
  | 'Lifestyle'
  | 'Monitoring'
  | 'Follow-up';

export type AnalysisMode = 'ai' | 'offline';

export interface NegativePoint {
  title: string;
  severity: NegativeSeverity;
  detail: string;
}

export interface PositiveRecommendation {
  title: string;
  category: RecommendationCategory;
  detail: string;
}

export interface HealthVitals {
  age: string;
  sex: string;
  temperature: string;
  temperatureUnit: 'C' | 'F';
  bloodPressure: string;
  heartRate: string;
  spo2: string;
  duration: string;
}

export interface ClinicalAnalysisPayload {
  title: string;
  urgency: UrgencyLevel;
  overview: string;
  negativePoints: NegativePoint[];
  positiveRecommendations: PositiveRecommendation[];
  redFlags: string[];
  clinicianQuestions: string[];
}

export interface AnalysisRecord {
  id: string;
  createdAt: string;
  symptoms: string;
  vitals: HealthVitals;
  source: AnalysisMode;
  liked: boolean;
  likeCount: number;
  pinned: boolean;
  analysis: ClinicalAnalysisPayload;
}

export const EMPTY_VITALS: HealthVitals = {
  age: '',
  sex: '',
  temperature: '',
  temperatureUnit: 'F',
  bloodPressure: '',
  heartRate: '',
  spo2: '',
  duration: '',
};

export interface SampleScenario {
  label: string;
  symptoms: string;
  vitals: HealthVitals;
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    label: 'Tension headache & fatigue',
    symptoms:
      'Dull aching pressure across both temples and behind the eyes for the past 2 days after long screen hours. Mild neck stiffness, slightly dehydrated, sleeping about 5.5 hours per night. No vision changes or nausea.',
    vitals: {
      age: '34',
      sex: 'Prefer not to say',
      temperature: '98.4',
      temperatureUnit: 'F',
      bloodPressure: '122/78',
      heartRate: '72',
      spo2: '98',
      duration: '2 days',
    },
  },
  {
    label: 'Cough & low-grade fever',
    symptoms:
      'Dry cough that turns slightly productive in the morning, sore throat, and mild body aches starting 3 days ago. Low-grade fever yesterday evening. Still able to drink fluids and walk around comfortably.',
    vitals: {
      age: '41',
      sex: 'Female',
      temperature: '100.4',
      temperatureUnit: 'F',
      bloodPressure: '118/74',
      heartRate: '86',
      spo2: '97',
      duration: '3 days',
    },
  },
  {
    label: 'Elevated blood pressure',
    symptoms:
      'Home cuff showed elevated readings three mornings in a row after a stressful week with extra salty takeout meals and poor sleep. Occasional mild lightheadedness when standing quickly. No chest pain or shortness of breath.',
    vitals: {
      age: '52',
      sex: 'Male',
      temperature: '98.2',
      temperatureUnit: 'F',
      bloodPressure: '148/92',
      heartRate: '81',
      spo2: '98',
      duration: '3 days',
    },
  },
];
