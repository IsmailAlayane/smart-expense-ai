import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = String(error.config?.url ?? "");
    const isAuthCall = url.includes("/auth/login") || url.includes("/auth/register");

    if (error.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem("access_token");
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/register") {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

export function apiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;

    if (typeof detail === "string") {
      return detail;
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => (typeof item?.msg === "string" ? item.msg : ""))
        .filter(Boolean);

      if (messages.length > 0) {
        return messages.join(" ");
      }
    }

    if (!error.response) {
      return "Le serveur est injoignable. Lance le backend sur le port 8000.";
    }
  }

  return fallback;
}

interface ApiTransaction {
  id: number;
  amount: number | string;
  category: string;
  description: string | null;
  transaction_type: "income" | "expense";
  transaction_date: string;
  recurring_expense_id?: number | null;
}

interface ApiBudget {
  id: number;
  category: string;
  limit_amount: number | string;
  month: number;
  year: number;
}

interface ApiSavingsGoal {
  id: number;
  title: string;
  target_amount: number | string;
  current_amount: number | string;
  deadline: string | null;
  priority?: number;
}

export interface Transaction {
  id: number;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: "income" | "expense";
  recurring_expense_id?: number | null;
}

export interface Budget {
  id: number;
  category: string;
  amount: number;
  month: number;
  year: number;
}

export interface SavingsGoal {
  id: number;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
  priority: number;
}

export interface Account {
  id: number;
  name: string;
  email: string;
  currency: string;
  monthly_income: number;
  other_income: number;
  initial_savings: number;
  declared_variable_spend: number;
}

function toTransaction(raw: ApiTransaction): Transaction {
  return {
    id: raw.id,
    amount: Number(raw.amount),
    category: raw.category,
    description: raw.description ?? "",
    date: String(raw.transaction_date).slice(0, 10),
    type: raw.transaction_type,
    recurring_expense_id: raw.recurring_expense_id ?? null,
  };
}

function toBudget(raw: ApiBudget): Budget {
  return {
    id: raw.id,
    category: raw.category,
    amount: Number(raw.limit_amount),
    month: raw.month,
    year: raw.year,
  };
}

function toSavingsGoal(raw: ApiSavingsGoal): SavingsGoal {
  return {
    id: raw.id,
    title: raw.title,
    targetAmount: Number(raw.target_amount),
    currentAmount: Number(raw.current_amount),
    deadline: raw.deadline,
    priority: raw.priority ?? 1,
  };
}

export const registerUser = (data: {
  name: string;
  email: string;
  password: string;
}) => api.post<Account>("/auth/register", data);

export const loginUser = (data: { email: string; password: string }) =>
  api.post<{ access_token: string; token_type: string }>("/auth/login", data);

export const getMe = () => api.get<Account>("/auth/me");

export function saveSession(token: string, account: Account) {
  localStorage.setItem("access_token", token);
  localStorage.setItem("user_name", account.name);
  localStorage.setItem("user_email", account.email);
}

export function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_name");
  localStorage.removeItem("user_email");
}

export const getTransactions = () =>
  api.get<ApiTransaction[]>("/transactions/").then((response) => ({
    ...response,
    data: response.data.map(toTransaction),
  }));

export const createTransaction = (data: {
  amount: number;
  category: string;
  description?: string;
  date: string;
  type: string;
}) =>
  api.post("/transactions/", {
    amount: data.amount,
    category: data.category,
    description: data.description || null,
    transaction_type: data.type,
    currency: "MAD",
    transaction_date: data.date,
  });

export const deleteTransaction = (id: number) =>
  api.delete(`/transactions/${id}`);

export const getBudgets = () =>
  api.get<ApiBudget[]>("/budgets/").then((response) => ({
    ...response,
    data: response.data.map(toBudget),
  }));

export const createBudget = (data: {
  category: string;
  amount: number;
  month?: number;
  year?: number;
}) => {
  const now = new Date();

  return api.post("/budgets/", {
    category: data.category,
    limit_amount: data.amount,
    currency: "MAD",
    month: data.month ?? now.getMonth() + 1,
    year: data.year ?? now.getFullYear(),
  });
};

export const deleteBudget = (id: number) => api.delete(`/budgets/${id}`);

export interface MlOptions {
  categories: string[];
  accounts: string[];
}

export interface ExpensePrediction {
  success: boolean;
  predicted_amount: number;
  currency: string;
}

export interface MlAnomaly {
  id: number;
  category: string;
  amount: number;
  date: string;
  message: string;
  anomaly_score: number;
}

export const getMlOptions = () => api.get<MlOptions>("/ml/options");

export const predictExpense = (data: {
  category: string;
  account: string;
  date: string;
}) => api.post<ExpensePrediction>("/ml/predict-expense", data);

export const getMlRecommendations = () =>
  api.get<{ recommendations: string[] }>("/ml/recommendations");

export const getMlAnomalies = () =>
  api.get<{ anomalies: MlAnomaly[] }>("/ml/anomalies");

export interface MonthlyForecast {
  mode: "initial" | "personalized";
  label: string;
  period: string;
  predicted_total: number;
  baseline_total: number;
  model_version: string;
  confidence: string;
  beats_baseline: boolean;
  currency: string;
  by_category: { category: string; predicted_amount: number; method: string }[];
  baseline_mae: number | null;
  model_mae: number | null;
  baseline_rmse?: number | null;
  model_rmse?: number | null;
  evaluation_source?: string;
}

export interface SavingsPlan {
  goal_id: number;
  goal_name: string;
  income: number;
  fixed_charges: number;
  variable_spend: number;
  forecast: MonthlyForecast;
  plan: {
    estimated_monthly_savings: number;
    remaining_to_fund: number;
    required_monthly_savings: number;
    monthly_gap: number;
    status: string;
    message: string;
    scenarios: { id: string; name: string; monthly_savings: number; months: number | null }[];
  };
}

export interface RecurringExpense {
  id: number;
  name: string;
  category: string;
  amount: number;
  next_due_date: string;
  frequency: string;
  status: string;
}

export interface AnomalyFlag {
  transaction_id: number;
  category: string;
  amount: number;
  score: number;
  reason: string;
  feedback: string;
}

export const updateProfile = (data: Partial<Account>) =>
  api.put<Account>("/auth/me", data);

export const updateTransaction = (id: number, data: Partial<Transaction>) =>
  api.put(`/transactions/${id}`, {
    amount: data.amount,
    category: data.category,
    description: data.description,
    transaction_type: data.type,
    transaction_date: data.date,
  });

export const previewCsv = (file: File) => {
  const body = new FormData();
  body.append("file", file);
  return api.post("/transactions/import/preview", body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const commitCsv = (payload: { mapping: Record<string, string>; rows: Record<string, string>[] }) =>
  api.post("/transactions/import/commit", payload);

export const getForecast = () => api.get<MonthlyForecast>("/forecast");

export const getPlan = (goalId: number) => api.get<SavingsPlan>(`/plan?goal_id=${goalId}`);

export const getRecurring = () => api.get<RecurringExpense[]>("/recurring/");

export const createRecurring = (data: {
  name: string;
  category: string;
  amount: number;
  next_due_date: string;
}) => api.post("/recurring/", data);

export const confirmRecurring = (id: number) => api.post(`/recurring/${id}/confirm`);

export const getAnomalyFlags = () => api.get<{ anomalies: AnomalyFlag[] }>("/anomalies");

export const getNotifications = () =>
  api.get<{ notifications: { kind: string; message: string }[] }>("/notifications");

export const suggestCategory = (description: string) =>
  api.post<{ category: string | null; caution: string }>("/ml/suggest-category", { description });

export const getEvaluation = () => api.get("/ml/evaluation");

export const sendAnomalyFeedback = (transactionId: number, feedback: "confirmed" | "normal") =>
  api.post(`/anomalies/${transactionId}/feedback`, { feedback });

export const createGoal = (data: {
  title: string;
  target_amount: number;
  current_amount: number;
  deadline?: string;
}) => api.post("/savings/", { ...data, currency: "MAD" });

export const getSavingsGoals = () =>
  api.get<ApiSavingsGoal[]>("/savings/").then((response) => ({
    ...response,
    data: response.data.map(toSavingsGoal),
  }));

export interface AssistantResponse {
  reply: string;
  source: "groq" | "fallback";
  model: string;
  note?: string;
}

export const askAssistant = (
  message: string,
  history?: { sender: "user" | "bot"; text: string }[]
) =>
  api.post<AssistantResponse>("/assistant/chat", {
    message,
    history: (history || []).map((h) => ({ sender: h.sender, text: h.text })),
  });

export default api;
