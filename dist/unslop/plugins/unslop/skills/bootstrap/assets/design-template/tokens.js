// Generated from tokens.json by design-check.mjs build. Do not edit (DS-12).
window.UNSLOP_TOKENS = {
  "meta": {
    "name": "Sample",
    "version": "0.1.0",
    "status": "proposed",
    "owner": "{{DESIGN_OWNER}}",
    "updated": "2026-11-30",
    "personality": [
      "Calm",
      "Precise",
      "Friendly"
    ],
    "promise": "Clear answers, no clutter.",
    "decision": "ADR-0010"
  },
  "color": {
    "light": {
      "bg": "#ffffff",
      "surface": "#f5f6fa",
      "surface-raised": "#ffffff",
      "border": "#d5d8e5",
      "border-strong": "#7c829c",
      "text": "#14162b",
      "text-muted": "#555b73",
      "primary": "#4338ca",
      "primary-hover": "#3730a3",
      "on-primary": "#ffffff",
      "primary-soft": "#e8e7fb",
      "accent": "#0b6e5b",
      "success": "#0f7a4a",
      "on-success": "#ffffff",
      "warning": "#8a5a00",
      "danger": "#b42318",
      "on-danger": "#ffffff",
      "info": "#1d5fa8",
      "focus": "#4338ca"
    },
    "dark": {
      "bg": "#0e1020",
      "surface": "#171a30",
      "surface-raised": "#1f2340",
      "border": "#343a5c",
      "border-strong": "#737a9e",
      "text": "#eceef8",
      "text-muted": "#a3a8c0",
      "primary": "#8b8cf8",
      "primary-hover": "#a5a6fa",
      "on-primary": "#10122a",
      "primary-soft": "#24265a",
      "accent": "#3fc8a6",
      "success": "#4ccf8f",
      "on-success": "#0b2418",
      "warning": "#f0c15a",
      "danger": "#ff8a80",
      "on-danger": "#2a0b08",
      "info": "#7ab4f5",
      "focus": "#a5a6fa"
    },
    "contrast": [
      [
        "text",
        "bg",
        4.5
      ],
      [
        "text-muted",
        "bg",
        4.5
      ],
      [
        "text",
        "surface",
        4.5
      ],
      [
        "text-muted",
        "surface",
        4.5
      ],
      [
        "text",
        "surface-raised",
        4.5
      ],
      [
        "text-muted",
        "surface-raised",
        4.5
      ],
      [
        "on-primary",
        "primary",
        4.5
      ],
      [
        "on-primary",
        "primary-hover",
        4.5
      ],
      [
        "text",
        "primary-soft",
        4.5
      ],
      [
        "on-success",
        "success",
        4.5
      ],
      [
        "on-danger",
        "danger",
        4.5
      ],
      [
        "primary",
        "bg",
        3
      ],
      [
        "accent",
        "bg",
        4.5
      ],
      [
        "success",
        "bg",
        4.5
      ],
      [
        "warning",
        "bg",
        4.5
      ],
      [
        "danger",
        "bg",
        4.5
      ],
      [
        "info",
        "bg",
        4.5
      ],
      [
        "focus",
        "bg",
        3
      ],
      [
        "border-strong",
        "bg",
        3
      ],
      [
        "border-strong",
        "surface",
        3
      ]
    ]
  },
  "font": {
    "import": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap",
    "license": "Inter, Space Grotesk and JetBrains Mono: SIL Open Font License 1.1 (check before release)",
    "family": {
      "sans": "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
      "display": "'Space Grotesk', Inter, system-ui, sans-serif",
      "mono": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
    },
    "weight": {
      "regular": 400,
      "medium": 500,
      "semibold": 600,
      "bold": 700
    }
  },
  "type": {
    "display": {
      "size": 48,
      "line": 58,
      "weight": 700,
      "family": "display",
      "tracking": -0.02
    },
    "h1": {
      "size": 32,
      "line": 40,
      "weight": 700,
      "family": "display",
      "tracking": -0.01
    },
    "h2": {
      "size": 24,
      "line": 32,
      "weight": 600,
      "family": "sans"
    },
    "h3": {
      "size": 20,
      "line": 28,
      "weight": 600,
      "family": "sans"
    },
    "body": {
      "size": 16,
      "line": 24,
      "weight": 400,
      "family": "sans"
    },
    "small": {
      "size": 14,
      "line": 20,
      "weight": 400,
      "family": "sans"
    },
    "caption": {
      "size": 12,
      "line": 16,
      "weight": 500,
      "family": "sans",
      "tracking": 0.02
    },
    "code": {
      "size": 14,
      "line": 20,
      "weight": 400,
      "family": "mono"
    }
  },
  "space": {
    "0": 0,
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 24,
    "6": 32,
    "7": 48,
    "8": 64
  },
  "radius": {
    "sm": 6,
    "md": 10,
    "lg": 16,
    "pill": 999
  },
  "shadow": {
    "sm": "0 1px 2px rgba(16, 18, 42, 0.08)",
    "md": "0 4px 14px rgba(16, 18, 42, 0.10)",
    "lg": "0 12px 32px rgba(16, 18, 42, 0.14)"
  },
  "size": {
    "target-min": 44,
    "control-height": 44,
    "focus-ring": 2,
    "icon": 20,
    "content-max": 1120
  },
  "motion": {
    "duration": {
      "fast": 120,
      "base": 200,
      "slow": 320
    },
    "easing": {
      "standard": "cubic-bezier(0.2, 0, 0, 1)",
      "exit": "cubic-bezier(0.4, 0, 1, 1)"
    }
  }
};
