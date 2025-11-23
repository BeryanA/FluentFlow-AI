
import React, { useEffect, useState } from 'react';
import { HistoryEntry } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Award, Calendar } from 'lucide-react';

const ProgressStats: React.FC = () => {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    const data = localStorage.getItem('fluentFlowHistory');
    if (data) {
      setHistory(JSON.parse(data));
    }
  }, []);

  if (history.length === 0) {
    return (
      <div className="bg-white p-8 rounded-xl text-center text-gray-500 border border-gray-100">
        <TrendingUp className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <h3 className="text-lg font-medium text-gray-900">No History Yet</h3>
        <p>Complete your first <b>Coach Analysis</b> or <b>Roleplay Session</b> to see your progress chart here.</p>
      </div>
    );
  }

  const averageScore = Math.round(history.reduce((acc, curr) => acc + curr.overallScore, 0) / history.length);
  const bestScore = Math.max(...history.map(h => h.overallScore));

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
        <div className="md:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-6 flex items-center">
                <TrendingUp className="w-5 h-5 mr-2 text-indigo-600" />
                Score History
            </h3>
            <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                            dataKey="date" 
                            tickFormatter={(str) => new Date(str).toLocaleDateString(undefined, {month:'short', day:'numeric'})} 
                            fontSize={12}
                            tick={{fill: '#94a3b8'}}
                        />
                        <YAxis domain={[0, 100]} fontSize={12} tick={{fill: '#94a3b8'}} />
                        <Tooltip 
                            contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                            labelFormatter={(label) => new Date(label).toLocaleString()}
                            formatter={(value, name, props) => [value, props.payload.source === 'roleplay' ? 'Roleplay Score' : (name === 'overallScore' ? 'Coach Score' : name)]}
                        />
                        <Line type="monotone" dataKey="overallScore" stroke="#4f46e5" strokeWidth={3} dot={{r: 4}} activeDot={{r: 6}} name="Score" />
                        <Line type="monotone" dataKey="phonemeAccuracy" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Accuracy" />
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4 text-xs text-gray-500">
                <div className="flex items-center"><div className="w-3 h-3 bg-indigo-600 rounded-full mr-2"></div>Overall Score</div>
                <div className="flex items-center"><div className="w-3 h-3 bg-sky-500 rounded-full mr-2"></div>Phoneme Accuracy</div>
            </div>
        </div>

        <div className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-indigo-100 text-sm font-medium">All-Time Best</span>
                    <Award className="w-5 h-5 text-yellow-300" />
                </div>
                <div className="text-4xl font-bold">{bestScore}%</div>
                <div className="mt-4 text-xs text-indigo-100 bg-white/20 inline-block px-2 py-1 rounded">
                    Top Performer
                </div>
            </div>

            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                 <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-500 text-sm font-medium">Average Score</span>
                    <TrendingUp className="w-5 h-5 text-green-500" />
                </div>
                <div className="text-3xl font-bold text-gray-800">{averageScore}%</div>
                <div className="mt-2 text-xs text-gray-400">Based on {history.length} sessions</div>
            </div>
        </div>
    </div>
  );
};

export default ProgressStats;
