import uuid, datetime as dt
from datetime import datetime
from decimal import Decimal
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import SavingsAccount, SavingsProduct, SavingsTransaction
from members.models import Member

def ensure_member_profile(user):
    if getattr(user, "member", None):
        return user.member
    existing = Member.objects.filter(email=user.email).first()
    if existing:
        user.member = existing
        user.save(update_fields=["member"])
        return existing
    member = Member.objects.create(
        first_name=user.first_name or user.username.split("@")[0],
        middle_name="-", last_name=user.last_name or "Member",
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
        user, member = request.user, ensure_member_profile(request.user)
        is_super = bool(user.is_superuser or user.role in ("AD", "MA"))
        products = SavingsProduct.objects.filter(is_active=True).order_by("-created_at") if is_super else SavingsProduct.objects.filter(id__in=SavingsAccount.objects.filter(member=member).values_list("product_id", flat=True), is_active=True).order_by("-created_at")
        circles_data, total_comm, total_vol = [], Decimal("0.00"), Decimal("0.00")
        for prod in products:
            accounts = list(SavingsAccount.objects.filter(product=prod).select_related("member").order_by("payout_position", "opened_at"))
            txns = list(SavingsTransaction.objects.filter(account__product=prod).select_related("account__member").order_by("-created_at"))
            is_treasurer = bool(prod.created_by_id == user.id or is_super)
            members_status, pool_total, round_pool, circle_comm = [], Decimal("0.00"), Decimal("0.00"), Decimal("0.00")
            current_recipient = None
            for idx, acc in enumerate(accounts, start=1):
                if acc.payout_position != idx:
                    acc.payout_position = idx
                    acc.save(update_fields=["payout_position"])
                if prod.circle_type == "rotating" and idx == prod.current_round:
                    current_recipient = {"position": idx, "name": f"{acc.member.first_name} {acc.member.last_name}".strip(), "membership_number": acc.member.membership_number, "has_received": acc.has_received_payout}
                m_txns = [t for t in txns if t.account_id == acc.id and t.transaction_type == "deposit"]
                all_conf = sum((t.amount for t in m_txns if t.status == "confirmed"), Decimal("0.00"))
                r_txns = [t for t in m_txns if t.round_number == prod.current_round] if prod.circle_type == "rotating" else m_txns
                conf = sum((t.amount for t in r_txns if t.status == "confirmed"), Decimal("0.00"))
                pend = [t for t in r_txns if t.status == "pending"]
                pool_total += all_conf
                round_pool += conf
                st = "pending" if pend else ("confirmed" if conf >= prod.target_contribution and prod.target_contribution > 0 else ("partial" if conf > 0 else "unpaid"))
                members_status.append({"account_number": acc.account_number, "membership_number": acc.member.membership_number, "name": f"{acc.member.first_name} {acc.member.last_name}".strip(), "payout_position": idx, "has_received_payout": acc.has_received_payout, "confirmed_total": str(conf), "lifetime_total": str(all_conf), "pending_amount": str(sum((t.amount for t in pend), Decimal("0.00"))), "status": st})
            for t in txns:
                if t.status == "confirmed":
                    circle_comm += t.commission_amount
            total_comm += circle_comm
            total_vol += pool_total
            pending_list = [{"id": t.id, "member_name": f"{t.account.member.first_name} {t.account.member.last_name}".strip(), "amount": str(t.amount), "round_number": t.round_number, "payment_method": t.payment_method, "external_reference": t.external_reference, "created_at": t.created_at} for t in txns if t.status == "pending"]
            circles_data.append({"id": prod.id, "name": prod.name, "circle_type": prod.circle_type, "current_round": prod.current_round, "total_rounds": len(accounts), "current_recipient": current_recipient, "invite_code": prod.invite_code or f"CIR-{prod.id:04d}", "target_contribution": str(prod.target_contribution), "commission_rate": str(prod.commission_rate), "pool_total": str(pool_total), "round_pool": str(round_pool), "circle_commission": str(circle_comm), "is_treasurer": is_treasurer, "members": members_status, "pending_contributions": pending_list})
        return Response({"is_super_admin": is_super, "member_number": member.membership_number, "total_platform_volume": str(total_vol), "total_platform_commission": str(total_comm), "circles": circles_data})

    @action(detail=False, methods=["post"])
    def create_circle(self, request):
        user, member = request.user, ensure_member_profile(request.user)
        name = (request.data.get("name") or "").strip()
        target = Decimal(str(request.data.get("target_contribution") or "50"))
        circle_type = request.data.get("circle_type") or "rotating"
        if not name:
            return Response({"detail": "Circle name is required."}, status=status.HTTP_400_BAD_REQUEST)
        code = f"CIR-{uuid.uuid4().hex[:5].upper()}"
        prod = SavingsProduct.objects.create(name=name, code=code, invite_code=code, created_by=user, target_contribution=target, circle_type=circle_type, current_round=1, is_active=True)
        SavingsAccount.objects.get_or_create(member=member, product=prod, defaults={"payout_position": 1})
        return Response({"id": prod.id, "name": prod.name, "invite_code": prod.invite_code}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"])
    def join(self, request):
        member = ensure_member_profile(request.user)
        invite_code = (request.data.get("invite_code") or "").strip().upper()
        prod = SavingsProduct.objects.filter(invite_code__iexact=invite_code, is_active=True).first()
        if not prod:
            return Response({"detail": "Invalid Circle invite code."}, status=status.HTTP_404_NOT_FOUND)
        next_pos = SavingsAccount.objects.filter(product=prod).count() + 1
        SavingsAccount.objects.get_or_create(member=member, product=prod, defaults={"payout_position": next_pos})
        return Response({"id": prod.id, "name": prod.name}, status=status.HTTP_200_OK)

    @action(detail=False, methods=["post"])
    def contribute(self, request):
        user, member = request.user, ensure_member_profile(request.user)
        prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
        amount = Decimal(str(request.data.get("amount") or "0"))
        if amount <= 0:
            return Response({"detail": "Amount must be greater than 0."}, status=status.HTTP_400_BAD_REQUEST)
        acc, _ = SavingsAccount.objects.get_or_create(member=member, product=prod)
        fee = (amount * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
        ref = f"TXN-{datetime.now().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"
        SavingsTransaction.objects.create(account=acc, transaction_type=SavingsTransaction.DEPOSIT, amount=amount, reference=ref, narration=f"Round {prod.current_round}", performed_by=user, status="pending", round_number=prod.current_round, payment_method=request.data.get("payment_method") or "EcoCash", external_reference=(request.data.get("external_reference") or "").strip(), commission_amount=fee)
        return Response({"detail": "Submitted for confirmation."}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"])
    def review(self, request):
        user = request.user
        txn = get_object_or_404(SavingsTransaction, id=request.data.get("transaction_id"))
        prod = txn.account.product
        if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
            return Response({"detail": "Only Circle Treasurer can confirm."}, status=status.HTTP_403_FORBIDDEN)
        with transaction.atomic():
            txn.status = "confirmed" if request.data.get("decision") == "confirmed" else "rejected"
            txn.save(update_fields=["status"])
            if txn.status == "confirmed":
                acc = txn.account
                acc.balance += txn.amount
                acc.save(update_fields=["balance"])
        return Response({"status": txn.status})

    @action(detail=False, methods=["post"])
    def disburse_round(self, request):
        user = request.user
        prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
        if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
            return Response({"detail": "Only Circle Treasurer can disburse rounds."}, status=status.HTTP_403_FORBIDDEN)
        accounts = list(SavingsAccount.objects.filter(product=prod).order_by("payout_position", "opened_at"))
        with transaction.atomic():
            for idx, acc in enumerate(accounts, start=1):
                if idx == prod.current_round:
                    acc.has_received_payout = True
                    acc.save(update_fields=["has_received_payout"])
            prod.current_round += 1
            prod.save(update_fields=["current_round"])
        return Response({"current_round": prod.current_round})
