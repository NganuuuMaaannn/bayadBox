import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://ukbwksiqzueclsvsqfiu.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVrYndrc2lxenVlY2xzdnNxZml1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc4MjYxNzMsImV4cCI6MjA3MzQwMjE3M30.iwcbs5xn9ArvEw0WWDGq09HTp9nHsiSa7w7tIsZk7Zs";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
