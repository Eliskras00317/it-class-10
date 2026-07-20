import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Mos e hidh gabimin menjëherë në import-time (do të prishte krejt build-in);
  // faqet qe e përdorin këtë klient tashmë kontrollojnë veç e veç nëse env
  // vars mungojnë dhe shfaqin mesazh të qartë (shih app/quizzes/[quizId]/page.tsx).
  console.warn(
    'Supabase env vars mungojnë: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (.env.local)'
  );
}
// Çdo herë që nxënësi hap një faqe të re, thirr këtë funksion
export const updateLastActive = async (userId: string) => {
  await supabase
    .from('students')
    .update({ last_active_date: new Date().toISOString() })
    .eq('id', userId);
};
export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '');