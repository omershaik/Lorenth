from typing import Any

TIER_LIMITS = {
    "free": {
        "reports_per_month": 3,
        "refinements_per_report": 2,
        "export_formats": ["pdf_watermarked", "markdown"],
        "pcl_enabled": False,
        "brief_library": False,
        "history_days": 30,
        "workspaces": 1,
    },
    "starter": {
        "reports_per_month": 15,
        "refinements_per_report": None,
        "export_formats": ["pdf", "docx"],
        "pcl_enabled": True,
        "pcl_types": ["csv", "xlsx", "url"],
        "pcl_storage_gb": 5,
        "brief_library": "save_only",
        "history_days": None,
        "workspaces": 1,
    },
    "professional": {
        "reports_per_month": None,
        "refinements_per_report": None,
        "export_formats": ["pdf", "docx", "pptx"],
        "pcl_enabled": True,
        "pcl_types": ["csv", "xlsx", "url", "pdf", "docx", "image"],
        "pcl_storage_gb": 20,
        "brief_library": "full",
        "history_days": None,
        "workspaces": 1,
    },
    "team": {
        "reports_per_month": None,
        "refinements_per_report": None,
        "export_formats": ["pdf", "docx", "pptx"],
        "pcl_enabled": True,
        "pcl_types": ["csv", "xlsx", "url", "pdf", "docx", "image", "audio"],
        "pcl_storage_gb": 100,
        "brief_library": "full",
        "history_days": None,
        "workspaces": 3,
    },
    "studio": {
        "reports_per_month": None,
        "refinements_per_report": None,
        "export_formats": ["pdf", "docx", "pptx"],
        "pcl_enabled": True,
        "pcl_types": ["csv", "xlsx", "url", "pdf", "docx", "image", "audio", "webhook"],
        "pcl_storage_gb": 500,
        "brief_library": "full",
        "history_days": None,
        "workspaces": None,
    },
    "enterprise": {
        "reports_per_month": None,
        "refinements_per_report": None,
        "export_formats": ["pdf", "docx", "pptx"],
        "pcl_enabled": True,
        "pcl_types": ["csv", "xlsx", "url", "pdf", "docx", "image", "audio", "webhook"],
        "pcl_storage_gb": None,
        "brief_library": "full",
        "history_days": None,
        "workspaces": None,
    },
}


def get_tier_limit(tier: str, key: str) -> Any:
    """Get a specific limit for a given tier.

    Args:
        tier: Tier name (e.g., "free", "professional", "team")
        key: Limit key to retrieve (e.g., "reports_per_month", "export_formats")

    Returns:
        The limit value for the given tier and key
        Returns None if tier or key doesn't exist

    Example:
        >>> get_tier_limit("professional", "reports_per_month")
        None
        >>> get_tier_limit("free", "reports_per_month")
        3
    """
    if tier not in TIER_LIMITS:
        return None

    tier_limits = TIER_LIMITS[tier]
    return tier_limits.get(key)
