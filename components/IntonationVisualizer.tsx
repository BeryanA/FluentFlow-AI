
import React, { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { IntonationPoint } from '../types';
import { generateIntonationData } from '../services/geminiService';
import { Music } from 'lucide-react';

interface IntonationVisualizerProps {
  text: string;
}

const IntonationVisualizer: React.FC<IntonationVisualizerProps> = ({ text }) => {
  const [data, setData] = useState<IntonationPoint[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchIntonation = async () => {
      setLoading(true);
      const result = await generateIntonationData(text);
      setData(result);
      setLoading(false);
    };
    if(text) fetchIntonation();
  }, [text]);

  if (loading) return <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Analyzing intonation curve...</div>;
  if (data.length === 0) return null;

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex items-center gap-2 mb-6">
        <div className="bg-purple-100 p-2 rounded-lg">
            <Music className="w-5 h-5 text-purple-600" />
        </div>
        <div>
            <h3 className="font-bold text-gray-900">Target Intonation Contour</h3>
            <p className="text-xs text-gray-500">Visual guide for stress and melody</p>
        </div>
      </div>
      
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorPitch" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#8884d8" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis dataKey="word" tick={{fontSize: 12}} interval={0} />
            <YAxis hide domain={[0, 100]} />
            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Area 
                type="monotone" 
                dataKey="pitch" 
                stroke="#8884d8" 
                strokeWidth={3}
                fillOpacity={1} 
                fill="url(#colorPitch)" 
            />
            {/* Highlight stressed words */}
            {data.map((point, index) => (
               point.stress && <ReferenceLine key={index} x={point.word} stroke="red" strokeDasharray="3 3" label={{ position: 'top', value: 'Stress', fill: 'red', fontSize: 10 }} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default IntonationVisualizer;
