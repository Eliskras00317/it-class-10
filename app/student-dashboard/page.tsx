'use client'; // E bëjmë client component sepse përdor useEffect për realtime

import { useEffect, useState } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import StudentDashboardContent from './components/StudentDashboardContent';
import { supabase } from '@/lib/supabase';

export default function StudentDashboardPage() {
  // State për të mbajtur të dhënat e nxënësit
  const [studentInfo, setStudentInfo] = useState({
    id: null as string | null,
    fullName: 'Duke u ngarkuar...',
    level: 'Beginner',
    xp: 0,
  });

  // Funksioni për të llogaritur nivelin bazuar në XP (e njëjta logjikë si te Admini)
  const getLevel = (xp: number) => {
    if (xp >= 3000) return 'Advanced';
    if (xp >= 1500) return 'Intermediate';
    return 'Beginner';
  };

  useEffect(() => {
    const updateAndFetchStudent = async () => {
      // 1. Marrim të dhënat e sesionit të nxënësit që është kyçur
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        // 2. Përditësojmë last_active_date në Supabase (Për t'i dalë "Në Linjë" adminit)
        await supabase
          .from('students')
          .update({ last_active_date: new Date().toISOString() })
          .eq('auth_id', user.id); // Përdorim auth_id pasi e pashë në databazë që e ke kështu

        // 3. Marrim të dhënat e plota të nxënësit (ID, Emri dhe XP)
        const { data: studentData } = await supabase
          .from('students')
          .select('id, full_name, xp')
          .eq('auth_id', user.id)
          .single();

        if (studentData) {
          setStudentInfo({
            id: studentData.id,
            fullName: studentData.full_name,
            level: getLevel(studentData.xp ?? 0),
            xp: studentData.xp ?? 0,
          });
        }
      }
    };

    // E thirrim menjëherë kur hapet faqja
    updateAndFetchStudent();

    // Krijimi i një intervali që e thërret këtë funksion çdo 60 sekonda (1 minutë)
    // Kjo e mban nxënësin gjithmonë "Në Linjë" për sa kohë që ka faqen të hapur
    const interval = setInterval(updateAndFetchStudent, 60000);

    // Pastrimi i intervalit kur mbyllet faqja
    return () => clearInterval(interval);
  }, []);

  return (
    <AppLayout
      role="student"
      userName={studentInfo.fullName}
      userLevel={studentInfo.level}
      userPoints={studentInfo.xp}
    >
      <StudentDashboardContent />
    </AppLayout>
  );
}