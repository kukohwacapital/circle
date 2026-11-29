import uuid, datetime as dt
from decimal import Decimal
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import SavingsAccount, SavingsProduct, SavingsTransaction
from members.models import Member
from . import circle_actions as act

def ensure_member_profile(user):
    if getattr(user, "member", None):
        return user.member
    existing = Member.objects.filter(email=user.email).first()
    if existing:
        user.member = existing
        user.save(update_fields=["member"])
        return existing
    member = Member.objects.create(
        first_name=user.first_name or user.username.split("@"),
        middle_name="-", last_name=user.last_name or "",
        national_id=f"ID-{uuid.uuid4().hex[:10].upper()}",
        phone_number="0000000000", email=user.email,
        date_of_birth=dt.date(1995, 1, 1), kra_pin="N/A",
        country="Zimbabwe", county="Harare", city="Harare",
    )
    user.member = member
    user.save(update_fields=["member"])
    return member

class CircleViewSet(viewsets.ViewSet):
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=["get"])
    def my(self, request):
        return act.get_my_circles(request, ensure_member_profile(request.user))

    @action(detail=False, methods=["post"])
    def create_circle(self, request):
        return act.create_circle(request, ensure_member_profile(request.user))

    @action(detail=False, methods=["post"])
    def join(self, request):
        return act.join_circle(request, ensure_member_profile(request.user))

    @action(detail=False, methods=["post"])
    def contribute(self, request):
        return act.contribute_circle(request, ensure_member_profile(request.user))

    @action(detail=False, methods=["post"])
    def review(self, request):
        return act.review_contribution(request)

    @action(detail=False, methods=["post"])
    def disburse_round(self, request):
        return act.disburse_round(request)

    @action(detail=False, methods=["post"])
    def pay_fee(self, request):
        return act.pay_fee(request)

    @action(detail=False, methods=["post"])
    def confirm_fee(self, request):
        return act.confirm_fee(request)

    @action(detail=False, methods=["post"])
    def delete_circle(self, request):
        return act.delete_circle(request)

    @action(detail=False, methods=["post"])
    def remove_member(self, request):
        return act.remove_member(request)

    @action(detail=False, methods=["post"])
    def review_member(self, request):
        return act.review_member(request)

    @action(detail=False, methods=["post"])
    def dismiss_removed(self, request):
        return act.dismiss_removed(request)

    @action(detail=False, methods=["post"])
    def end_circle(self, request):
        return act.end_circle(request)

    @action(detail=False, methods=["post"])
    def leave_completed(self, request):
        return act.leave_completed(request)

    @action(detail=False, methods=["get"])
    def history(self, request):
        from members.models import Member
        m = getattr(request.user, "member", None) or Member.objects.filter(email=request.user.email).first()
        return act.get_circle_history(request, m)
