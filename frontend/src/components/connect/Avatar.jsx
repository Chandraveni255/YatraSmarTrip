export const Avatar = ({ p, size = "w-14 h-14" }) => {
  if (p.avatar) return <img src={p.avatar} alt={p.name} className={`${size} rounded-full object-cover`} />;
  return <div className={`${size} rounded-full bg-teal-700 text-white grid place-items-center font-bold`}>{(p.name || "T")[0]}</div>;
};
