import type {
  ClinicalAnalysisPayload,
  HealthVitals,
  NegativePoint,
  PositiveRecommendation,
  UrgencyLevel,
} from '../types/analysis';

function parseBloodPressure(bp: string): { systolic: number; diastolic: number } | null {
  const match = bp.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/);
  if (!match) return null;
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  if (Number.isNaN(systolic) || Number.isNaN(diastolic)) return null;
  return { systolic, diastolic };
}

function toCelsius(val: string, unit: 'C' | 'F'): number | null {
  const num = parseFloat(val);
  if (Number.isNaN(num)) return null;
  return unit === 'F' ? ((num - 32) * 5) / 9 : num;
}

export function runOfflineAnalysis(
  symptoms: string,
  vitals: HealthVitals
): ClinicalAnalysisPayload {
  const text = symptoms.toLowerCase();
  const negativePoints: NegativePoint[] = [];
  const positiveRecommendations: PositiveRecommendation[] = [];
  const redFlags: string[] = [];
  const clinicianQuestions: string[] = [];

  const state: { urgency: UrgencyLevel } = { urgency: 'routine' };
  const elevateUrgency = (next: UrgencyLevel) => {
    const order: Record<UrgencyLevel, number> = {
      routine: 0,
      monitor: 1,
      prompt: 2,
      urgent: 3,
    };
    if (order[next] > order[state.urgency]) state.urgency = next;
  };

  // --- Check vitals first ---
  const tempC = toCelsius(vitals.temperature, vitals.temperatureUnit);
  if (tempC !== null) {
    if (tempC >= 39.4) {
      elevateUrgency('urgent');
      negativePoints.push({
        title: 'High fever detected in reported vitals',
        severity: 'high',
        detail: `A temperature of ${vitals.temperature}°${vitals.temperatureUnit} (${tempC.toFixed(1)}°C) exceeds common high-fever thresholds and can accelerate dehydration or signal a more significant infection.`,
      });
      redFlags.push('Fever staying at or above 103°F (39.4°C) or accompanied by stiff neck or confusion.');
    } else if (tempC >= 38.0) {
      elevateUrgency('monitor');
      negativePoints.push({
        title: 'Elevated body temperature',
        severity: 'moderate',
        detail: `A reading of ${vitals.temperature}°${vitals.temperatureUnit} suggests a mild-to-moderate fever, commonly linked to viral or bacterial immune responses.`,
      });
    } else if (tempC < 35.5) {
      elevateUrgency('prompt');
      negativePoints.push({
        title: 'Below-normal body temperature',
        severity: 'high',
        detail: `A temperature of ${vitals.temperature}°${vitals.temperatureUnit} is lower than typical baseline. Re-check with a calibrated thermometer and monitor for chills or drowsiness.`,
      });
    }
  }

  const bp = parseBloodPressure(vitals.bloodPressure);
  if (bp) {
    if (bp.systolic >= 180 || bp.diastolic >= 120) {
      elevateUrgency('urgent');
      negativePoints.push({
        title: 'Severely elevated blood pressure reading',
        severity: 'high',
        detail: `A reading of ${bp.systolic}/${bp.diastolic} mmHg is in the hypertensive crisis range. Re-measure after 5 minutes of seated rest; seek urgent care if persistent or paired with symptoms.`,
      });
      redFlags.push('Blood pressure of 180/120 mmHg or higher with headache, vision changes, chest pain, or breathlessness.');
    } else if (bp.systolic >= 140 || bp.diastolic >= 90) {
      elevateUrgency('prompt');
      negativePoints.push({
        title: 'Elevated blood pressure above target range',
        severity: 'moderate',
        detail: `A reading of ${bp.systolic}/${bp.diastolic} mmHg sits in Stage 2 hypertension territory if repeated across separate days.`,
      });
      positiveRecommendations.push({
        title: 'Log morning and evening seated readings',
        category: 'Monitoring',
        detail: 'Rest quietly for 5 minutes with feet flat and arm supported at heart level, then average two readings one minute apart to share with your clinician.',
      });
    } else if (bp.systolic >= 130 || bp.diastolic >= 80) {
      elevateUrgency('monitor');
      negativePoints.push({
        title: 'Mildly elevated blood pressure',
        severity: 'watch',
        detail: `A reading of ${bp.systolic}/${bp.diastolic} mmHg is slightly above optimal resting range and can be influenced by stress, caffeine, sodium, or poor sleep.`,
      });
    } else if (bp.systolic < 90 || bp.diastolic < 60) {
      elevateUrgency('monitor');
      negativePoints.push({
        title: 'Lower-than-typical blood pressure',
        severity: 'moderate',
        detail: `A reading of ${bp.systolic}/${bp.diastolic} mmHg can contribute to dizziness or lightheadedness, particularly when standing quickly.`,
      });
    }
  }

  const hr = parseFloat(vitals.heartRate);
  if (!Number.isNaN(hr)) {
    if (hr > 120 || hr < 45) {
      elevateUrgency('prompt');
      negativePoints.push({
        title: 'Markedly atypical resting heart rate',
        severity: 'high',
        detail: `A resting pulse of ${hr} bpm falls outside the usual adult range (60–100 bpm). Confirm manually and evaluate promptly if accompanied by dizziness or palpitations.`,
      });
    } else if (hr > 100) {
      elevateUrgency('monitor');
      negativePoints.push({
        title: 'Elevated resting heart rate',
        severity: 'watch',
        detail: `A pulse of ${hr} bpm can reflect fever, dehydration, stress, caffeine intake, or inadequate rest.`,
      });
    }
  }

  const spo2 = parseFloat(vitals.spo2);
  if (!Number.isNaN(spo2)) {
    if (spo2 < 92) {
      elevateUrgency('urgent');
      negativePoints.push({
        title: 'Low oxygen saturation reading',
        severity: 'high',
        detail: `An SpO₂ reading of ${spo2}% is below safe typical thresholds. Verify sensor placement on a warm finger and seek urgent medical care if confirmed.`,
      });
      redFlags.push('Oxygen saturation remaining below 92% or worsening shortness of breath.');
    } else if (spo2 < 95) {
      elevateUrgency('prompt');
      negativePoints.push({
        title: 'Borderline oxygen saturation',
        severity: 'moderate',
        detail: `An SpO₂ reading of ${spo2}% is slightly below typical healthy baselines (95–100%). Monitor closely for breathing effort or cough progression.`,
      });
    }
  }

  // --- Symptom pattern checks ---
  const hasEmergencyTerms =
    /chest pain|chest pressure|shortness of breath|difficulty breathing|can't breathe|cannot breathe|slurred speech|facial droop|one-sided weakness|severe bleeding|fainting|unconscious|suicidal|overdose|anaphylaxis|swelling of (face|lips|tongue|throat)/.test(
      text
    );

  if (hasEmergencyTerms) {
    elevateUrgency('urgent');
    negativePoints.push({
      title: 'Potential urgent warning symptom noted',
      severity: 'high',
      detail: 'Your description includes symptoms that can require immediate in-person evaluation to rule out serious cardiac, respiratory, or neurological emergencies.',
    });
    positiveRecommendations.push({
      title: 'Seek prompt emergency medical evaluation',
      category: 'Immediate Care',
      detail: 'If these symptoms are active right now or worsening, contact emergency services or have someone take you to the nearest emergency department instead of waiting for home care.',
    });
    redFlags.push('Chest discomfort, sudden breathlessness, new weakness/numbness, confusion, or severe swelling.');
  }

  const hasHeadache = /headache|migraine|temple|behind (the )?eyes|neck stiffness/.test(text);
  const hasScreenOrSleep = /screen|computer|laptop|phone|sleep|insomnia|tired|fatigue|exhausted/.test(text);
  const hasRespiratory = /cough|sore throat|congestion|runny nose|sneez|sinus|flu|cold|fever|chills|body ache/.test(text);
  const hasGI = /nausea|vomit|diarrhea|stomach|abdom|bloat|heartburn|reflux|cramp|constipat/.test(text);
  const hasCardio = /blood pressure|hypertension|palpitat|racing heart|dizzy|lighthead|sodium|salt/.test(text);
  const hasMSK = /back pain|joint|knee|shoulder|muscle|sprain|swollen|stiff|ache/.test(text);
  const hasSkin = /rash|itch|hives|redness|eczema|burn|cut|wound|bite/.test(text);

  if (hasHeadache) {
    elevateUrgency(state.urgency === 'routine' ? 'monitor' : state.urgency);
    negativePoints.push({
      title: 'Tension, eye strain, or dehydration burden',
      severity: 'watch',
      detail: 'Bilateral pressure headaches with eye or neck discomfort are frequently worsened by sustained focus, dehydration, skipped meals, or disrupted sleep.',
    });
    negativePoints.push({
      title: 'Risk of recurring trigger cycles',
      severity: 'watch',
      detail: 'Pushing through fatigue without visual or postural breaks can prolong headache duration and amplify muscle tension along the neck and shoulders.',
    });
    positiveRecommendations.push({
      title: 'Apply structured visual and hydration resets',
      category: 'Immediate Care',
      detail: 'Drink a full glass of water, pause screen exposure for 15–20 minutes, apply a cool or warm compress to the forehead or neck, and dim harsh overhead glare.',
    });
    positiveRecommendations.push({
      title: 'Check ergonomics and posture breaks',
      category: 'Lifestyle',
      detail: 'Follow the 20-20-20 rule (look 20 feet away for 20 seconds every 20 minutes) and keep screens at eye level to unload neck strain.',
    });
    clinicianQuestions.push('Could my headache pattern be related to vision prescription changes, tension, or migraine?');
    redFlags.push('Sudden "thunderclap" headache, vision loss, fever with severe neck stiffness, or head injury.');
  }

  if (hasRespiratory) {
    elevateUrgency(state.urgency === 'routine' ? 'monitor' : state.urgency);
    negativePoints.push({
      title: 'Airway irritation and fluid loss risk',
      severity: 'moderate',
      detail: 'Coughing, sore throat, and low-grade fever increase fluid needs and can worsen fatigue if rest is interrupted.',
    });
    negativePoints.push({
      title: 'Possibility of progression or contagion',
      severity: 'watch',
      detail: 'Early viral respiratory symptoms often peak between days 2 and 5 and can be transmitted to household members during close contact.',
    });
    positiveRecommendations.push({
      title: 'Prioritize warm hydration and airway moisture',
      category: 'Immediate Care',
      detail: 'Sip water, broth, or warm herbal tea throughout the day. Honey (for adults and children over age 1) and cool-mist humidification can help calm cough irritation.',
    });
    positiveRecommendations.push({
      title: 'Track symptom trajectory over 72 hours',
      category: 'Monitoring',
      detail: 'Record morning/evening temperature and note whether cough color, breathing comfort, or throat pain is trending better or worse.',
    });
    clinicianQuestions.push('Would testing for viral respiratory causes or an in-person lung exam be helpful at this stage?');
    redFlags.push('Shortness of breath at rest, persistent chest pain when coughing, or fever returning after improving.');
  }

  if (hasGI) {
    elevateUrgency(state.urgency === 'routine' ? 'monitor' : state.urgency);
    negativePoints.push({
      title: 'Dehydration and electrolyte depletion',
      severity: 'moderate',
      detail: 'Digestive upset, diarrhea, or reduced appetite can deplete sodium, potassium, and fluids faster than plain water alone replaces.',
    });
    positiveRecommendations.push({
      title: 'Rehydrate slowly with gentle electrolytes',
      category: 'Immediate Care',
      detail: 'Take small, frequent sips of oral rehydration solution, diluted juice, or clear broth, and transition to bland, low-fat foods as tolerated.',
    });
    clinicianQuestions.push('Could any recent medications, foods, or stress factors be contributing to my stomach symptoms?');
    redFlags.push('Inability to keep liquids down for 24 hours, dark or absent urination, severe localized abdominal pain, or blood in stool.');
  }

  if (hasCardio) {
    elevateUrgency(state.urgency === 'routine' ? 'prompt' : state.urgency);
    negativePoints.push({
      title: 'Cardiovascular strain from sustained triggers',
      severity: 'moderate',
      detail: 'High sodium intake, disrupted sleep, and acute stress temporarily constrict blood vessels and elevate resting pressure and pulse.',
    });
    positiveRecommendations.push({
      title: 'Lower sodium and prioritize recovery sleep',
      category: 'Lifestyle',
      detail: 'Favor whole, minimally processed foods for the next several days, stay hydrated, avoid excess caffeine/alcohol, and aim for a consistent 7–8 hour sleep window.',
    });
    positiveRecommendations.push({
      title: 'Rise gradually to reduce dizziness',
      category: 'Immediate Care',
      detail: 'Sit at the edge of the bed or chair for a few seconds before standing to avoid sudden postural dips in blood pressure.',
    });
    clinicianQuestions.push('Do these home blood pressure readings warrant a follow-up visit, lab panel, or medication review?');
    redFlags.push('Fainting, persistent irregular/racing heartbeat, or sudden chest pressure.');
  }

  if (hasMSK) {
    negativePoints.push({
      title: 'Overuse or inflammatory flare risk',
      severity: 'watch',
      detail: 'Repeated loading of a stiff or painful joint/muscle without adequate recovery can extend discomfort and limit mobility.',
    });
    positiveRecommendations.push({
      title: 'Use gentle movement and temperature care',
      category: 'Lifestyle',
      detail: 'Avoid heavy aggravating strain while keeping light range-of-motion movement. Ice can help fresh swelling; gentle heat often eases tight muscles.',
    });
    clinicianQuestions.push('Would targeted physical therapy stretches help prevent this discomfort from returning?');
  }

  if (hasSkin) {
    negativePoints.push({
      title: 'Secondary irritation or infection potential',
      severity: 'watch',
      detail: 'Scratching irritated skin breaks the protective barrier and can introduce bacteria or prolong healing.',
    });
    positiveRecommendations.push({
      title: 'Keep the area clean, calm, and documented',
      category: 'Monitoring',
      detail: 'Wash gently with lukewarm water and mild fragrance-free cleanser. Taking a well-lit photo daily helps track whether redness is shrinking or spreading.',
    });
    redFlags.push('Rapidly spreading redness, warmth, pus, fever, or facial/throat swelling.');
  }

  if (hasScreenOrSleep) {
    negativePoints.push({
      title: 'Sleep debt amplifying physical symptoms',
      severity: 'watch',
      detail: 'Short sleep lowers pain thresholds, slows tissue recovery, and nudges stress hormones and resting heart rate upward.',
    });
    positiveRecommendations.push({
      title: 'Protect a consistent wind-down routine',
      category: 'Lifestyle',
      detail: 'Dim screens 45 minutes before bed, keep the bedroom cool and quiet, and aim for a regular wake time to restore energy and resilience.',
    });
  }

  // Ensure rich baseline content if input was very brief or general
  if (negativePoints.length === 0) {
    negativePoints.push({
      title: 'Limited context increases uncertainty',
      severity: 'watch',
      detail: 'Without duration, severity trends, or current medications, general symptom reviews cannot rule out underlying contributors.',
    });
    negativePoints.push({
      title: 'Risk of overlooking subtle progression',
      severity: 'watch',
      detail: 'Mild symptoms that feel stable today can evolve over 48–72 hours if rest, hydration, or underlying triggers are not addressed.',
    });
  }

  if (positiveRecommendations.length < 3) {
    positiveRecommendations.push({
      title: 'Maintain hydration, nutrition, and rest',
      category: 'Lifestyle',
      detail: 'Steady fluid intake, balanced meals, and restorative sleep support normal immune and cardiovascular recovery.',
    });
    positiveRecommendations.push({
      title: 'Keep a brief symptom timeline',
      category: 'Monitoring',
      detail: 'Note when symptoms started, what makes them better or worse, and any medications or supplements taken so you have clear facts ready.',
    });
    positiveRecommendations.push({
      title: 'Follow up if symptoms persist or worsen',
      category: 'Follow-up',
      detail: 'If discomfort lingers beyond several days or interferes with daily tasks, schedule a routine check-in with a licensed healthcare professional.',
    });
  }

  if (redFlags.length === 0) {
    redFlags.push('Symptoms rapidly intensifying, spreading, or lasting noticeably longer than expected.');
    redFlags.push('New chest pain, trouble breathing, severe dizziness, confusion, or high fever.');
  }

  if (clinicianQuestions.length === 0) {
    clinicianQuestions.push('Are there specific warning signs that mean I should return sooner?');
    clinicianQuestions.push('Which lifestyle adjustments or monitoring steps would be most useful for me?');
    clinicianQuestions.push('Should we review any medications, allergies, or recent lab results alongside these symptoms?');
  }

  let title = 'General Health Observation Review';
  if (hasEmergencyTerms) title = 'Urgent Warning Signs Detected';
  else if (hasHeadache) title = 'Headache & Fatigue Symptom Review';
  else if (hasRespiratory) title = 'Respiratory & Fever Symptom Review';
  else if (hasCardio || (bp && (bp.systolic >= 140 || bp.diastolic >= 90))) title = 'Blood Pressure & Recovery Review';
  else if (hasGI) title = 'Digestive Comfort & Hydration Review';
  else if (hasMSK) title = 'Joint & Muscle Strain Review';
  else if (hasSkin) title = 'Skin Irritation & Monitoring Review';

  const overviewByUrgency: Record<UrgencyLevel, string> = {
    urgent:
      'This offline reference check flagged potential urgent indicators in your entered symptoms or vitals. Please prioritize prompt in-person medical assessment and do not rely solely on home monitoring.',
    prompt:
      'Your entered information highlights findings that merit timely follow-up with a healthcare clinician. Track your readings carefully and reduce contributing stressors while arranging an evaluation.',
    monitor:
      'These symptoms appear suitable for careful short-term observation alongside supportive self-care. Monitor for any escalation over the next 24–72 hours and check in with a clinician if symptoms persist.',
    routine:
      'Based on the offline clinical reference rules, your reported information shows no immediate emergency markers. Keep tracking how you feel and follow routine supportive care.',
  };

  return {
    title,
    urgency: state.urgency,
    overview: overviewByUrgency[state.urgency],
    negativePoints: negativePoints.slice(0, 5),
    positiveRecommendations: positiveRecommendations.slice(0, 5),
    redFlags: Array.from(new Set(redFlags)).slice(0, 4),
    clinicianQuestions: Array.from(new Set(clinicianQuestions)).slice(0, 4),
  };
}
