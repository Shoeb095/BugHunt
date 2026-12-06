export const KEYS = {
  PLAYER: 'hunt_player',
  SETTINGS: 'hunt_settings',
  CURRENT_MISSION: 'hunt_current_mission',
  MISSION_HISTORY: 'hunt_mission_history',
  AUTH: 'hunt_auth',
  ACCOUNTS: 'hunt_accounts'
};

export function load(key) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : null;
  } catch (error) {
    console.error(`Error parsing localStorage item: ${key}`, error);
    return null;
  }
}

export function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error(`Error saving to localStorage item: ${key}`, error);
  }
}

export function remove(key) {
  localStorage.removeItem(key);
}

export function clearAll() {
  Object.values(KEYS).forEach(key => {
    localStorage.removeItem(key);
  });
}

export function exists(key) {
  return localStorage.getItem(key) !== null;
}
