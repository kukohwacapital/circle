from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import AccountViewSet, ProductViewSet, TransactionViewSet
from .circle_views import CircleViewSet
app_name = "accounts"

# allow the urlconf to be automatically generated.
router = DefaultRouter()
router.register(r'accounts', AccountViewSet, basename='accounts')
router.register(r'products', ProductViewSet, basename='products')
router.register(r'transactions', TransactionViewSet, basename='transactions')
router.register(r'circles', CircleViewSet, basename='circles')

urlpatterns = router.urls
