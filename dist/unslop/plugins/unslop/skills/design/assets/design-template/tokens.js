// Generated from tokens.json by design-check.mjs build. Do not edit (TOK-2).
window.UNSLOP_TOKENS = {
  "meta": {
    "name": "Sample",
    "version": "0.2.0",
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
      "bg": "#f5f5f7",
      "surface": "#ffffff",
      "surface-raised": "#ffffff",
      "border": "rgba(0, 0, 0, 0.08)",
      "border-strong": "#7c7f8c",
      "text": "#1b1c21",
      "text-secondary": "#5a5d69",
      "text-tertiary": "#8b8e99",
      "primary": "#4338ca",
      "primary-hover": "#3730a3",
      "on-primary": "#ffffff",
      "primary-soft": "#ecebfc",
      "success": "#0f7a4a",
      "on-success": "#ffffff",
      "warning": "#8a5a00",
      "danger": "#b42318",
      "on-danger": "#ffffff",
      "info": "#1d5fa8",
      "focus": "#4338ca"
    },
    "dark": {
      "bg": "#0f1014",
      "surface": "#1a1b21",
      "surface-raised": "#24252d",
      "border": "rgba(255, 255, 255, 0.1)",
      "border-strong": "#767a8c",
      "text": "#f1f1f4",
      "text-secondary": "#a8aab6",
      "text-tertiary": "#6f7180",
      "primary": "#8b8cf8",
      "primary-hover": "#a5a6fa",
      "on-primary": "#10122a",
      "primary-soft": "#272850",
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
        "text",
        "surface",
        4.5
      ],
      [
        "text",
        "surface-raised",
        4.5
      ],
      [
        "text-secondary",
        "bg",
        4.5
      ],
      [
        "text-secondary",
        "surface",
        4.5
      ],
      [
        "text-secondary",
        "surface-raised",
        4.5
      ],
      [
        "text-tertiary",
        "surface",
        3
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
        "surface",
        4.5
      ],
      [
        "success",
        "surface",
        4.5
      ],
      [
        "warning",
        "surface",
        4.5
      ],
      [
        "danger",
        "surface",
        4.5
      ],
      [
        "info",
        "surface",
        4.5
      ],
      [
        "focus",
        "bg",
        3
      ],
      [
        "border-strong",
        "surface",
        3
      ],
      [
        "border-strong",
        "bg",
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
      "role": "heading",
      "size": 48,
      "line": 54,
      "weight": 700,
      "family": "display",
      "tracking": -0.025
    },
    "h1": {
      "role": "heading",
      "size": 32,
      "line": 38,
      "weight": 700,
      "family": "display",
      "tracking": -0.02
    },
    "h2": {
      "role": "heading",
      "size": 24,
      "line": 28,
      "weight": 600,
      "family": "sans",
      "tracking": -0.01
    },
    "h3": {
      "role": "heading",
      "size": 20,
      "line": 24,
      "weight": 600,
      "family": "sans"
    },
    "body": {
      "role": "body",
      "size": 16,
      "line": 24,
      "weight": 400,
      "family": "sans"
    },
    "small": {
      "role": "body",
      "size": 14,
      "line": 21,
      "weight": 400,
      "family": "sans"
    },
    "label": {
      "role": "label",
      "size": 12,
      "line": 16,
      "weight": 600,
      "family": "sans",
      "uppercase": true,
      "tracking": 0.04
    },
    "code": {
      "role": "body",
      "size": 14,
      "line": 21,
      "weight": 400,
      "family": "mono"
    }
  },
  "space": {
    "1": 8,
    "2": 16,
    "3": 24,
    "4": 32,
    "5": 48,
    "6": 64
  },
  "space-micro": {
    "1": 4,
    "2": 12,
    "3": 20
  },
  "radius": {
    "sm": 8,
    "md": 16,
    "lg": 24,
    "full": 9999
  },
  "size": {
    "target-min": 44,
    "control-height": 36,
    "focus-ring": 2,
    "icon": 20,
    "card-padding": 16,
    "section-gap": 48,
    "content-max": 1200,
    "prose-ch": 68
  },
  "grid": {
    "desktop": {
      "columns": 12,
      "gutter": 24,
      "margin": 32
    },
    "mobile": {
      "columns": 4,
      "gutter": 16,
      "margin": 16
    }
  },
  "shadow": {
    "light": {
      "sm": "0 1px 2px rgba(16, 18, 32, 0.06), 0 2px 6px rgba(16, 18, 32, 0.04)",
      "md": "0 1px 2px rgba(16, 18, 32, 0.06), 0 8px 24px rgba(16, 18, 32, 0.08)",
      "lg": "0 2px 4px rgba(16, 18, 32, 0.06), 0 16px 40px rgba(16, 18, 32, 0.12)"
    },
    "dark": {
      "sm": "inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      "md": "inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      "lg": "inset 0 1px 0 rgba(255, 255, 255, 0.12)"
    }
  },
  "blur": {
    "chrome": 16
  },
  "layer": {
    "dropdown": 1000,
    "sticky": 1100,
    "overlay": 1200,
    "modal": 1300,
    "toast": 1400
  },
  "motion": {
    "duration": {
      "instant": 80,
      "fast": 150,
      "base": 200,
      "slow": 250
    },
    "easing": {
      "enter": "cubic-bezier(0, 0, 0.2, 1)",
      "exit": "cubic-bezier(0.4, 0, 1, 1)",
      "standard": "cubic-bezier(0.2, 0, 0, 1)"
    }
  }
};
