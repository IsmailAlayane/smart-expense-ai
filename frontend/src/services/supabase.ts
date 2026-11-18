import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://mcwhptncuvrrckhsekds.supabase.co";
const supabaseAnonKey = "sb_publishable_pHfaE34A-LzJPPi9gMp0SQ_wYP_vZLz";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);