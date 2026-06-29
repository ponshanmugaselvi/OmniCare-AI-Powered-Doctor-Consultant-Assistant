from supabase import create_client, Client
from config import get_settings
import logging

logger = logging.getLogger(__name__)
settings = get_settings()

_supabase_client: Client | None = None


def get_supabase() -> Client:
    """Returns a singleton Supabase client."""
    global _supabase_client
    if _supabase_client is None:
        if not settings.supabase_url or not settings.supabase_key:
            logger.warning("Supabase credentials not configured. Running in demo mode.")
            return None
        _supabase_client = create_client(settings.supabase_url, settings.supabase_key)
    return _supabase_client


def get_supabase_admin() -> Client:
    """Returns a Supabase client with service role key (admin access)."""
    if not settings.supabase_url or not settings.supabase_service_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_service_key)
