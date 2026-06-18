import * as tf from '@tensorflow/tfjs';
import { medicalKnowledge, redFlags } from '../data/medicalKnowledge.js';

const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/[’']/g, '‘')
    .replace(/[^\p{L}\p{N}/.°\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function analyzeText(input) {
  const text = normalize(input);
  const alerts = redFlags.filter((flag) => text.includes(normalize(flag)));

  const ranked = medicalKnowledge
    .map((item) => {
      const matchedSymptoms = item.symptoms.filter((symptom) => text.includes(normalize(symptom)));
      const exactNameBoost = text.includes(normalize(item.name)) || text.includes(normalize(item.area)) ? 2 : 0;
      const score = matchedSymptoms.length * 2 + exactNameBoost;
      return {
        ...item,
        matchedSymptoms,
        textScore: score,
      };
    })
    .filter((item) => item.textScore > 0)
    .sort((a, b) => b.textScore - a.textScore);

  return {
    alerts,
    matches: ranked.length ? ranked : medicalKnowledge.slice(0, 3).map((item) => ({ ...item, matchedSymptoms: [] })),
  };
}

export async function analyzeImage(imageElement) {
  await tf.ready();

  const stats = tf.tidy(() => {
    const pixels = tf.browser.fromPixels(imageElement).resizeBilinear([96, 96]).toFloat().div(255);
    const [r, g, b] = tf.split(pixels, 3, 2);
    const brightness = pixels.mean().dataSync()[0];
    const redness = r.sub(g.add(b).div(2)).relu().mean().dataSync()[0];
    const contrast = pixels.sub(brightness).abs().mean().dataSync()[0];
    return { brightness, redness, contrast };
  });

  const tags = [];
  if (stats.redness > 0.075) tags.push('redness', 'skin');
  if (stats.brightness > 0.68) tags.push('bright');
  if (!tags.length) tags.push('general');

  const imageMatches = medicalKnowledge
    .map((item) => {
      const tagScore = item.visualHints.reduce((sum, hint) => sum + (tags.includes(hint) ? 1 : 0), 0);
      const score = tagScore + Math.min(stats.redness * 8, 1.5) + Math.min(stats.contrast * 3, 1);
      return {
        ...item,
        imageScore: Number(score.toFixed(2)),
      };
    })
    .filter((item) => item.imageScore > 0.8)
    .sort((a, b) => b.imageScore - a.imageScore)
    .slice(0, 3);

  return {
    stats,
    tags,
    matches: imageMatches,
  };
}

export function combineResults(textResult, imageResult) {
  const map = new Map();

  textResult.matches.forEach((item) => {
    map.set(item.id, {
      ...item,
      confidence: Math.min(94, 42 + item.textScore * 12),
      evidence: item.matchedSymptoms.length
        ? `Mos simptomlar: ${item.matchedSymptoms.join(', ')}`
        : 'Matnda aniq simptom topilmadi, umumiy profil asosida ko‘rsatildi.',
    });
  });

  imageResult?.matches.forEach((item) => {
    const existing = map.get(item.id);
    const imageConfidence = Math.min(88, 38 + item.imageScore * 18);
    if (existing) {
      map.set(item.id, {
        ...existing,
        confidence: Math.min(97, Math.round((existing.confidence + imageConfidence) / 2 + 8)),
        evidence: `${existing.evidence}. Rasm tahlili ham mos belgilarni ko‘rsatdi.`,
      });
    } else {
      map.set(item.id, {
        ...item,
        confidence: Math.round(imageConfidence),
        evidence: 'Rasmning rang va kontrast xususiyatlari bo‘yicha ehtimoliy moslik.',
      });
    }
  });

  return [...map.values()].sort((a, b) => b.confidence - a.confidence).slice(0, 4);
}
