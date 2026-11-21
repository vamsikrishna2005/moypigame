from app.routers.rooms import router as rooms_router
from app.routers.challenges import router as challenges_router
from app.routers.stats import router as stats_router

__all__ = ["rooms_router", "challenges_router", "stats_router"]
