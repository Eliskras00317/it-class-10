'use client';

import React from 'react';
import { ResponsiveContainer, LineChart, Line } from 'recharts';

interface Props {
  data: number[];
  color: string;
}

export default function SparklineChart({ data, color }: Props) {
  const chartData = data.map((v, i) => ({ v, i }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={chartData}>
        <Line
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}