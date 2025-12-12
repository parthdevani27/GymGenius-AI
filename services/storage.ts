import { AppState, WeeklyPlan, DailyLog } from '../types';
import { DEFAULT_PLAN } from '../constants';

const STORAGE_KEY = 'gym_genius_data_v1';
const CUSTOM_URL_KEY = 'gym_genius_custom_api_url';

// Dynamic API URL generation to support accessing from other devices on the same network
const getApiUrl = () => {
  // Check for a manual override first
  const custom = localStorage.getItem(CUSTOM_URL_KEY);
  if (custom) return custom;

  const hostname = window.location.hostname;
  // Assumes backend is running on port 3001 of the same host serving the frontend
  return `http://${hostname}:3001/api/sync`;
};

// Exported for UI to display/update
export const getCurrentApiUrl = () => getApiUrl();

export const setCustomApiUrl = (url: string) => {
  localStorage.setItem(CUSTOM_URL_KEY, url);
};

export const resetApiUrl = () => {
  localStorage.removeItem(CUSTOM_URL_KEY);
};

// Helper to load from LocalStorage as a fallback
const loadFromLocal = (): AppState => {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return {
        weeklyPlan: DEFAULT_PLAN,
        logs: {}
      };
    }
    return JSON.parse(serialized);
  } catch (e) {
    console.error("Failed to load local data", e);
    return {
      weeklyPlan: DEFAULT_PLAN,
      logs: {}
    };
  }
};

interface LoadResult {
  data: AppState;
  source: 'cloud' | 'local';
}

// Async load function favoring API but falling back to LocalStorage
export const loadData = async (): Promise<LoadResult> => {
  const url = getApiUrl();
  try {
    console.log(`Attempting to sync with: ${url}`);
    // Add a timeout to fetch so it doesn't hang forever on mobile
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
    
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const json = await response.json();
      if (json.data) {
        console.log("✅ Loaded data from MongoDB");
        // Update local storage with fresh cloud data
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(json.data));
        } catch(e) { console.warn("Failed to update local cache"); }
        return { data: json.data, source: 'cloud' };
      } else {
        // Connected but no data yet
        return { data: loadFromLocal(), source: 'cloud' };
      }
    } else {
        console.warn(`Server responded with status: ${response.status}`);
    }
  } catch (error) {
    console.warn("❌ Could not reach MongoDB backend. Falling back to local storage.", error);
    console.log("Ensure 'node server.js' is running and the device is on the same network.");
  }
  
  return { data: loadFromLocal(), source: 'local' };
};

export const saveData = async (data: AppState): Promise<boolean> => {
  // 1. Always save to LocalStorage for redundancy/offline safety
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save to local storage", e);
  }

  // 2. Try to save to MongoDB
  const url = getApiUrl();
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ data }),
    });
    
    if (response.ok) {
        console.log("✅ Saved to Cloud");
        return true;
    } else {
        console.warn("❌ Failed to save to Cloud, server error");
        return false;
    }
  } catch (error) {
    console.error("❌ Failed to save to MongoDB (Backend might be offline):", error);
    return false;
  }
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};