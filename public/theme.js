const root = document.documentElement;
const systemTheme = matchMedia('(prefers-color-scheme: dark)');

const readChoice = () => {
  try {
    return localStorage.getItem('theme');
  } catch {
    return null;
  }
};

const saveChoice = (theme) => {
  try {
    localStorage.setItem('theme', theme);
  } catch {}
};

const currentTheme = () => root.dataset.theme ?? (systemTheme.matches ? 'dark' : 'light');

const choice = readChoice();
if (choice === 'light' || choice === 'dark') root.dataset.theme = choice;

document.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('[data-theme-button]');
  const describe = () => {
    const label = button.dataset[currentTheme() === 'dark' ? 'toLight' : 'toDark'];
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  button.addEventListener('click', () => {
    root.dataset.theme = currentTheme() === 'dark' ? 'light' : 'dark';
    saveChoice(root.dataset.theme);
    describe();
  });
  systemTheme.addEventListener('change', describe);
  describe();
  button.hidden = false;
});
