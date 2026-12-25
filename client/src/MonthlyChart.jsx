import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function MonthlyChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="date" tickFormatter={(value) => value.slice(-2)} />
        <YAxis domain={['dataMin - 10', 'dataMax + 10']} />
        <Tooltip labelFormatter={(value) => value} />
        <Line type="monotone" dataKey="average" name="Average mg/dl" stroke="#6b2d73" />
      </LineChart>
    </ResponsiveContainer>
  );
}
