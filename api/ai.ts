import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

// ---------------------------------------------------------------
// This route proxies all Gemini AI calls from the frontend.
// The GEMINI_API_KEY stays in Vercel env vars — never sent to browser.
// Frontend calls:  POST /api/ai  { input: "...", context: "..." }
// ---------------------------------------------------------------

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const { input, context } = req.body || {};
  if (!input) return res.status(400).json({ error: 'Missing input' });

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return res.status(500).json({ error: 'AI service not configured' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [
        {
          role: 'user',
          parts: [{ text: `Context: ${context || 'No context provided'}\n\nUser Question: ${input}` }],
        },
      ],
      config: {
        systemInstruction:
          'You are Sortyx AI, a specialized assistant for a smart waste management IoT system. ' +
          'Be professional, helpful, and concise. ' +
          'When bins are full or battery is low, mention it prominently. ' +
          'Use the provided sensor context to give accurate, data-driven answers.',
      },
    });

    const text =
      (response as any).text ||
      (response as any)?.candidates?.[0]?.content?.parts?.[0]?.text ||
      '';

    return res.status(200).json({ text });
  } catch (err) {
    console.error('AI proxy error:', err);
    return res.status(500).json({ error: 'AI service error' });
  }
}
