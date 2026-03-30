/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        table: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
        view: { bg: '#dcfce7', border: '#22c55e', text: '#166534' },
        procedure: { bg: '#ffedd5', border: '#f97316', text: '#9a3412' },
        function: { bg: '#f3e8ff', border: '#a855f7', text: '#6b21a8' },
        trigger: { bg: '#fee2e2', border: '#ef4444', text: '#991b1b' },
        jobstep: { bg: '#cffafe', border: '#06b6d4', text: '#155e75' },
      },
    },
  },
  plugins: [],
};
