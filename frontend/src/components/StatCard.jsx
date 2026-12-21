
import { ArrowUpRight } from "lucide-react";

function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="stat-card">

      <div className="stat-top">
        <span>{title}</span>

        <div
          className="stat-icon"
          style={{
            color: color,
            backgroundColor: `${color}18`,
          }}
        >
          <Icon size={20} />
        </div>
      </div>

      <div className="stat-value">
        {value}
      </div>

      <div className="stat-description">
        {description}
      </div>

      <ArrowUpRight
        size={16}
        color="#A5A19A"
        style={{
          position: "absolute",
          right: "22px",
          bottom: "20px",
        }}
      />

    </div>
  );
}

export default StatCard;
