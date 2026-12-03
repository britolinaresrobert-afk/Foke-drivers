import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoBirthDate(dateStr: string): boolean {
  const match = ISO_DATE_REGEX.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const currentYear = new Date().getFullYear();
  if (year < 1900 || year > currentYear) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/extract-cedula-dob', async (req, res) => {
    const rawDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
    const match = DATA_URL_REGEX.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({
        error: 'Formato de imagen inválido. Envía una foto JPG, PNG o WEBP válida.',
      });
      return;
    }

    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const base64Data = match[2].replace(/\s+/g, '');
    if (!base64Data || base64Data.length > 7_500_000) {
      res.status(400).json({
        error: 'La imagen supera el tamaño permitido para lectura automática.',
      });
      return;
    }

    const ai = getGenAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'La lectura automática de cédula no está configurada en el servidor.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: [
              'Analiza esta fotografía de una cédula de identidad y electoral de República Dominicana (JCE).',
              'Localiza el campo "FECHA DE NACIMIENTO" (puede estar escrita con el mes en letras en español como "15 AGOSTO 1990" o "15 AGO 1990", o numérica como "15/08/1990" o "15-08-1990").',
              'Convierte esa fecha al formato exacto YYYY-MM-DD.',
              'No uses la fecha de expiración ni otra fecha del documento.',
              'Si la foto no muestra claramente una fecha de nacimiento legible, responde found: false y fechaNacimiento: "".',
            ].join(' '),
          },
        ],
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              found: {
                type: Type.BOOLEAN,
                description: 'True si la fecha de nacimiento fue leída con claridad.',
              },
              fechaNacimiento: {
                type: Type.STRING,
                description: 'Fecha de nacimiento en formato YYYY-MM-DD o cadena vacía.',
              },
            },
            required: ['found', 'fechaNacimiento'],
          },
        },
      });

      const rawText = response.text?.trim() ?? '';
      let parsed: { found?: unknown; fechaNacimiento?: unknown } = {};
      if (rawText) {
        parsed = JSON.parse(rawText) as { found?: unknown; fechaNacimiento?: unknown };
      }

      const candidateDate =
        typeof parsed.fechaNacimiento === 'string' ? parsed.fechaNacimiento.trim() : '';

      if (parsed.found === true && isValidIsoBirthDate(candidateDate)) {
        res.json({
          found: true,
          fechaNacimiento: candidateDate,
        });
        return;
      }

      res.json({
        found: false,
        fechaNacimiento: '',
      });
    } catch (error) {
      console.error('Error extracting Dominican cedula birth date:', error);
      res.status(500).json({
        error: 'No se pudo leer la fecha de nacimiento de la cédula en este momento.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Foke Drivers server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
