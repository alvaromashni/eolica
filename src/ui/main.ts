import './theme.css';
import { gameData } from '../data';
import { createCombatScreen } from './combat/screen';

function parseSeedFromUrl(): number {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isInteger(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

const root = document.getElementById('app');
if (root) {
  createCombatScreen(root, gameData, parseSeedFromUrl());
}
