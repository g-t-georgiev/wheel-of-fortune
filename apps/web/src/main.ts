import './styles/main.css';
import { Launcher } from './launcher/Launcher';

window.addEventListener('load', () => {
  const launcher = new Launcher();
  launcher.launch().catch((err) => {
    console.error('Failed to launch Wheel of Fortune:', err);
  });
});
