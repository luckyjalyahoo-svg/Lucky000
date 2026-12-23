import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short, calm 4-7 word clinical summary title.',
    },
    urgency: {
      type: 'string',
      enum: ['routine', 'monitor', 'prompt', 'urgent'],
      description: 'Triage urgency classification based on symptoms and vitals.',
    },
    overview: {
      type: 'string',
      description: 'Concise 2-3 sentence plain-language overview of what the input suggests. Never claim a definitive diagnosis.',
    },
    negativePoints: {
      type: 'array',
      description: '3 to 5 potential negative points, risks, warning signs, or contributing factors to keep in mind.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short risk or concern headline.' },
          severity: {
            type: 'string',
            enum: ['watch', 'moderate', 'high'],
            description: 'Relative attention level.',
          },
          detail: {
            type: 'string',
            description: 'Clear 1-2 sentence clinical rationale grounded in the submitted data.',
          },
        },
        required: ['title', 'severity', 'detail'],
      },
    },
    positiveRecommendations: {
      type: 'array',
      description: '3 to 5 positive, actionable recommendations, supportive observations, or protective next steps.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short recommendation headline.' },
          category: {
            type: 'string',
            enum: ['Immediate Care', 'Lifestyle', 'Monitoring', 'Follow-up'],
          },
          detail: {
            type: 'string',
            description: 'Practical, safe 1-2 sentence step the user can take.',
          },
        },
        required: ['title', 'category', 'detail'],
      },
    },
    redFlags: {
      type: 'array',
      description: '2 to 4 specific warning symptoms that would warrant urgent or emergency evaluation.',
      items: { type: 'string' },
    },
    clinicianQuestions: {
      type: 'array',
      description: '2 to 4 concise, helpful questions to ask a doctor or healthcare professional.',
      items: { type: 'string' },
    },
  },
  required: [
    'title',
    'urgency',
    'overview',
    'negativePoints',
    'positiveRecommendations',
    'redFlags',
    'clinicianQuestions',
  ],
} as const;

const SYSTEM_INSTRUCTION = [
  'You are an evidence-informed clinical triage and health literacy analyst.',
  'Provide calm, balanced, plain-language health information organized into potential negative points/risks and positive actionable recommendations.',
  'Never diagnose a condition definitively, never prescribe specific prescription doses, and never fabricate test results.',
  'Pay close attention to any vital signs provided (temperature, blood pressure, heart rate, SpO2, age, duration).',
  'If inputs mention severe emergency indicators (chest pain, difficulty breathing, stroke signs, severe bleeding, SpO2 below 92%, confusion, or fever above 39.4 C / 103 F), set urgency to "urgent" and clearly highlight seeking emergency medical care in both negativePoints and redFlags.',
  'Keep each detail concise, grounded, and easy to scan.',
].join(' ');

interface AnalyzeRequestBody {
  symptoms?: string;
  vitals?: {
    age?: string;
    sex?: string;
    temperature?: string;
    temperatureUnit?: 'C' | 'F';
    bloodPressure?: string;
    heartRate?: string;
    spo2?: string;
    duration?: string;
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/analyze', async (req, res) => {
    const body = (req.body || {}) as AnalyzeRequestBody;
    const symptoms = typeof body.symptoms === 'string' ? body.symptoms.trim() : '';

    if (!symptoms || symptoms.length < 5) {
      res.status(400).json({
        error: 'Please enter a brief description of your symptoms or health data (at least 5 characters).',
      });
      return;
    }

    if (symptoms.length > 5000) {
      res.status(400).json({
        error: 'Input is too long. Please keep your description under 5,000 characters.',
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error:
          'AI analysis is currently unavailable because GEMINI_API_KEY is not configured. Check the Settings > Secrets panel, or switch to Offline Reference mode.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const vitals = body.vitals || {};
    const vitalLines: string[] = [];
    if (vitals.age?.trim()) vitalLines.push(`Age: ${vitals.age.trim()}`);
    if (vitals.sex?.trim()) vitalLines.push(`Sex: ${vitals.sex.trim()}`);
    if (vitals.duration?.trim()) vitalLines.push(`Duration: ${vitals.duration.trim()}`);
    if (vitals.temperature?.trim()) {
      vitalLines.push(`Temperature: ${vitals.temperature.trim()} °${vitals.temperatureUnit || 'F'}`);
    }
    if (vitals.bloodPressure?.trim()) vitalLines.push(`Blood Pressure: ${vitals.bloodPressure.trim()} mmHg`);
    if (vitals.heartRate?.trim()) vitalLines.push(`Heart Rate: ${vitals.heartRate.trim()} bpm`);
    if (vitals.spo2?.trim()) vitalLines.push(`SpO2: ${vitals.spo2.trim()}%`);

    const prompt = [
      'Analyze the following patient-reported health information and return the structured JSON report.',
      vitalLines.length > 0 ? `\nReported vitals & context:\n${vitalLines.join('\n')}` : '',
      `\nReported symptoms / health notes:\n${symptoms}`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI service returned an empty response. Please try again or use Offline Reference mode.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'Unable to parse the AI analysis response. Please try again.',
        });
        return;
      }

      res.json({ analysis: parsed, source: 'ai' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('Gemini analysis error:', message);

      if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(message)) {
        res.status(403).json({
          error: 'Your Gemini API key could not be authorized. Please verify it in Settings > Secrets, or switch to Offline Reference mode.',
          code: 'AUTH_ERROR',
        });
        return;
      }

      if (/RESOURCE_EXHAUSTED|429|quota/i.test(message)) {
        res.status(429).json({
          error: 'The AI analysis service has hit a rate or quota limit. Wait a moment and try again, or switch to Offline Reference mode.',
          code: 'RATE_LIMIT',
        });
        return;
      }

      res.status(502).json({
        error: 'Unable to complete AI analysis right now. Please try again or switch to Offline Reference mode.',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(ai) });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClairMed server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
