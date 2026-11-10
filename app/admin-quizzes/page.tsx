import React from 'react';
import AppLayout from '@/components/ui/AppLayout';
import QuizBuilderLayout from './components/QuizBuilderLayout';

export default function AdminQuizzesPage() {
  return (
    <AppLayout role="admin" userName="Msc. Elis Krasniqi" userLevel="Pro" userPoints={0}>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Menaxhimi i Quiz-eve</h1>
          <p className="text-sm text-muted-foreground mt-1">Krijo, modifiko dhe publiko quiz-e për nxënësit</p>
        </div>
        <QuizBuilderLayout />
      </div>
    </AppLayout>
  );
}