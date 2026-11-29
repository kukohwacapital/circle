import uuid
from datetime import datetime
from decimal import Decimal
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from .models import SavingsAccount, SavingsProduct, SavingsTransaction, RoundPayout

def get_my_circles(request, member):
    user = request.user
    is_super = bool(user.is_superuser or user.role in ("AD", "MA"))
    is_advisor = bool(user.role == "CA")
    q = (request.query_params.get("q") or "").strip()
    if (is_super or is_advisor) and (q or request.query_params.get("all") == "1"):
        products = SavingsProduct.objects.filter(is_active=True, invite_code__iexact=q) if q else SavingsProduct.objects.filter().order_by("-created_at")
    elif is_advisor:
        products = SavingsProduct.objects.filter(is_active=True, invite_code__iexact=q) if q else SavingsProduct.objects.filter(id__in=SavingsAccount.objects.filter(member=member).values_list("product_id", flat=True), )
    else:
        products = SavingsProduct.objects.filter(id__in=SavingsAccount.objects.filter(member=member).values_list("product_id", flat=True), ).order_by("-created_at")
    circles_data, total_comm, total_vol = [], Decimal("0.00"), Decimal("0.00")
    for prod in products:
        all_accs = list(SavingsAccount.objects.filter(product=prod).select_related("member").order_by("payout_position", "opened_at"))
        accounts = [x for x in all_accs if x.membership_status == "active"]
        pending_members = [{"account_number": x.account_number, "name": f"{x.member.first_name} {x.member.last_name}".strip(), "membership_number": x.member.membership_number} for x in all_accs if x.membership_status == "pending"]
        txns = list(SavingsTransaction.objects.filter(account__product=prod).select_related("account__member").order_by("-created_at"))
        is_treasurer = bool(prod.created_by_id == user.id)
        my_acc = next((x for x in all_accs if x.member_id == member.id), None)
        if my_acc and my_acc.membership_status == "archived" and not is_treasurer:
            continue
        if my_acc and my_acc.membership_status in ("removed", "declined") and not is_treasurer:
            my_txns = [{"id": t.id, "amount": str(t.amount), "round_number": t.round_number, "payment_method": t.payment_method, "external_reference": t.external_reference, "created_at": t.created_at} for t in txns if t.account_id == my_acc.id and t.transaction_type == "deposit" and t.status == "confirmed"]
            circles_data.append({"id": prod.id, "name": prod.name, "invite_code": prod.invite_code, "is_removed_member": my_acc.membership_status == "removed", "is_declined_member": my_acc.membership_status == "declined", "my_contributions": my_txns})
            continue
        if my_acc and my_acc.membership_status == "pending" and not is_treasurer:
            circles_data.append({"id": prod.id, "name": prod.name, "circle_type": prod.circle_type, "is_pending_member": True})
            continue
        members_status, pool_total, round_pool, circle_comm = [], Decimal("0.00"), Decimal("0.00"), Decimal("0.00")
        current_recipient = None
        for idx, acc in enumerate(accounts, start=1):
            if acc.payout_position != idx:
                acc.payout_position = idx
                acc.save(update_fields=["payout_position"])
            if prod.circle_type == "rotating" and idx == prod.current_round:
                current_recipient = {"position": idx, "name": f"{acc.member.first_name} {acc.member.last_name}".strip()}
            m_txns = [t for t in txns if t.account_id == acc.id and t.transaction_type == "deposit"]
            all_conf = sum((t.amount for t in m_txns if t.status == "confirmed"), Decimal("0.00"))
            r_txns = [t for t in m_txns if t.round_number == prod.current_round] if prod.circle_type == "rotating" else m_txns
            conf = sum((t.amount for t in r_txns if t.status == "confirmed"), Decimal("0.00"))
            pend = [t for t in r_txns if t.status == "pending"]
            pool_total += all_conf
            round_pool += conf
            st = "pending" if pend else ("confirmed" if conf >= prod.target_contribution and prod.target_contribution > 0 else ("partial" if conf > 0 else "unpaid"))
            can_remove = bool(is_treasurer and prod.created_by_id != getattr(getattr(acc.member, "user_account", None), "id", None) and conf == 0)
            members_status.append({"account_number": acc.account_number, "membership_number": acc.member.membership_number, "name": f"{acc.member.first_name} {acc.member.last_name}".strip(), "payout_position": idx, "has_received_payout": acc.has_received_payout, "confirmed_total": str(conf), "status": st, "can_remove": can_remove})
        for t in txns:
            if t.status == "confirmed":
                circle_comm += t.commission_amount
        round_fee = (round_pool * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
        net_round_payout = (round_pool - round_fee).quantize(Decimal("0.01"))
        total_comm += circle_comm
        total_vol += pool_total
        pending_list = [{"id": t.id, "member_name": f"{t.account.member.first_name} {t.account.member.last_name}".strip(), "amount": str(t.amount), "payment_method": t.payment_method, "external_reference": t.external_reference} for t in txns if t.status == "pending"]
        circles_data.append({"id": prod.id, "name": prod.name, "circle_type": prod.circle_type, "current_round": prod.current_round, "total_rounds": len(accounts), "current_recipient": current_recipient, "invite_code": prod.invite_code or f"CIR-{prod.id:04d}", "target_contribution": str(prod.target_contribution), "commission_rate": str(prod.commission_rate), "pool_total": str(pool_total), "round_pool": str(round_pool), "round_fee": str(round_fee), "net_round_payout": str(net_round_payout), "circle_commission": str(circle_comm), "fee_status": prod.fee_status, "fee_reference": prod.fee_reference, "is_treasurer": is_treasurer, "is_completed": not prod.is_active, "members": members_status, "pending_contributions": pending_list, "confirmed_contributions": [{"id": t.id, "member_number": t.account.member.membership_number, "member_name": f"{t.account.member.first_name} {t.account.member.last_name}".strip(), "amount": str(t.amount), "round_number": t.round_number, "payment_method": t.payment_method, "external_reference": t.external_reference, "created_at": t.created_at} for t in txns if t.transaction_type == "deposit" and t.status == "confirmed"], "pending_members": pending_members, "payout_history": [{"id": rp.id, "round_number": rp.round_number, "recipient_name": f"{rp.recipient.first_name} {rp.recipient.last_name}".strip(), "gross_amount": str(rp.gross_amount), "fee_amount": str(rp.fee_amount), "net_amount": str(rp.net_amount), "payout_reference": rp.payout_reference, "disbursed_at": rp.disbursed_at} for rp in RoundPayout.objects.filter(product=prod).select_related("recipient")]})
    return Response({"is_super_admin": is_super, "is_advisor": is_advisor, "member_number": member.membership_number, "total_platform_volume": str(total_vol) if is_super else None, "total_platform_commission": str(total_comm) if is_super else None, "circles": circles_data})
def create_circle(request, member):
    name = (request.data.get("name") or "").strip()
    raw_t = str(request.data.get("target_contribution") or "").strip()
    target = Decimal(raw_t) if raw_t else Decimal("0.00")
    circle_type = request.data.get("circle_type") or "rotating"
    if not name:
        return Response({"detail": "Circle name is required."}, status=status.HTTP_400_BAD_REQUEST)
    code = f"CIR-{uuid.uuid4().hex[:5].upper()}"
    prod = SavingsProduct.objects.create(name=name, code=code, invite_code=code, created_by=request.user, target_contribution=target, circle_type=circle_type, current_round=1, )
    SavingsAccount.objects.get_or_create(member=member, product=prod, defaults={"payout_position": 1})
    return Response({"id": prod.id, "name": prod.name, "invite_code": prod.invite_code}, status=status.HTTP_201_CREATED)

def join_circle(request, member):
    prod = SavingsProduct.objects.filter(invite_code__iexact=(request.data.get("invite_code") or "").strip(), ).first()
    if not prod:
        return Response({"detail": "Invalid Circle invite code."}, status=status.HTTP_404_NOT_FOUND)
    acc, created = SavingsAccount.objects.get_or_create(member=member, product=prod, defaults={"payout_position": 999, "membership_status": "pending"})
    if not created and acc.membership_status in ("removed", "declined"):
        acc.membership_status = "pending"
        acc.save(update_fields=["membership_status"])
    return Response({"id": prod.id, "name": prod.name, "membership_status": acc.membership_status}, status=status.HTTP_200_OK)

def contribute_circle(request, member):
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    amount = Decimal(str(request.data.get("amount") or "0"))
    ext_ref = (request.data.get("external_reference") or "").strip()
    if amount <= 0:
        return Response({"detail": "Amount must be greater than 0."}, status=status.HTTP_400_BAD_REQUEST)
    if not ext_ref:
        return Response({"detail": "Receipt / Reference code is required."}, status=status.HTTP_400_BAD_REQUEST)
    acc = SavingsAccount.objects.filter(member=member, product=prod).first()
    if not acc or acc.membership_status != "active":
        return Response({"detail": "Your join request is still pending Treasurer approval."}, status=status.HTTP_403_FORBIDDEN)
    fee = (amount * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
    ref = f"TXN-{datetime.now().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"
    SavingsTransaction.objects.create(account=acc, transaction_type=SavingsTransaction.DEPOSIT, amount=amount, reference=ref, narration=f"Round {prod.current_round}", performed_by=request.user, status="pending", round_number=prod.current_round, payment_method=request.data.get("payment_method") or "EcoCash", external_reference=(request.data.get("external_reference") or "").strip(), commission_amount=fee)
    return Response({"detail": "Submitted for confirmation."}, status=status.HTTP_201_CREATED)

def review_contribution(request):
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

def disburse_round(request):
    user = request.user
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
        return Response({"detail": "Only Circle Treasurer can complete rounds."}, status=status.HTTP_403_FORBIDDEN)
    acc_num = (request.data.get("recipient_account") or "").strip()
    payout_ref = (request.data.get("payout_reference") or "").strip()
    if not acc_num:
        return Response({"detail": "Please select which member was paid."}, status=status.HTTP_400_BAD_REQUEST)
    recipient_acc = get_object_or_404(SavingsAccount, account_number=acc_num, product=prod)
    r_txns = list(SavingsTransaction.objects.filter(account__product=prod, transaction_type="deposit", status="confirmed", round_number=prod.current_round))
    gross = sum((t.amount for t in r_txns), Decimal("0.00"))
    if gross <= Decimal("0.00"):
        return Response({"detail": f"Cannot complete Round {prod.current_round} with US$0.00 contributed."}, status=status.HTTP_400_BAD_REQUEST)
    active_accs = list(SavingsAccount.objects.filter(product=prod, membership_status="active").select_related("member"))
    unpaid_names = [f"{x.member.first_name} {x.member.last_name}".strip() for x in active_accs if sum((t.amount for t in r_txns if t.account_id == x.id), Decimal("0.00")) < prod.target_contribution] if prod.circle_type == "rotating" else []
    if unpaid_names:
        return Response({"detail": f"Awaiting confirmed payments from {', '.join(unpaid_names)} before advancing."}, status=status.HTTP_400_BAD_REQUEST)
    fee = (gross * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
    if fee > Decimal("0.00") and prod.fee_status != "paid":
        return Response({"detail": f"Kukohwa {prod.commission_rate}% fee (US${fee:.2f}) must be confirmed before completing Round {prod.current_round}."}, status=status.HTTP_400_BAD_REQUEST)
    net_payout = (gross - fee).quantize(Decimal("0.01"))
    rec_name = f"{recipient_acc.member.first_name} {recipient_acc.member.last_name}".strip()
    with transaction.atomic():
        RoundPayout.objects.create(product=prod, round_number=prod.current_round, recipient=recipient_acc.member, gross_amount=gross, fee_amount=fee, net_amount=net_payout, payout_reference=payout_ref, disbursed_by=user)
        SavingsTransaction.objects.create(reference=f"PAY-{uuid.uuid4().hex[:8].upper()}", account=recipient_acc, transaction_type="withdrawal", amount=net_payout, round_number=prod.current_round, payment_method="Round Payout", external_reference=payout_ref, narration=f"Round {prod.current_round} Payout — {prod.name} paid to {rec_name}" + (f" (Ref: {payout_ref})" if payout_ref else ""), status="confirmed", performed_by=user)
        recipient_acc.has_received_payout = True
        recipient_acc.save(update_fields=["has_received_payout"])
        if prod.circle_type == "rotating":
            prod.current_round += 1
        prod.fee_status = "unpaid"
        prod.fee_reference = ""
        prod.save(update_fields=["current_round", "fee_status", "fee_reference"])
    msg = f"Paid US${net_payout:.2f} to {rec_name}! Advanced to Round {prod.current_round}." if prod.circle_type == "rotating" else f"Disbursed US${net_payout:.2f} from {prod.name} to {rec_name}!"
    return Response({"detail": msg, "net_amount": str(net_payout), "recipient": rec_name, "current_round": prod.current_round})

def pay_fee(request):
    user = request.user
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
        return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
    fee_ref = (request.data.get("fee_reference") or "").strip()
    if not fee_ref:
        return Response({"detail": "Please enter the EcoCash, InnBucks, or payment reference code before submitting."}, status=status.HTTP_400_BAD_REQUEST)
    prod.fee_reference = fee_ref
    prod.fee_status = "pending"
    prod.save(update_fields=["fee_reference", "fee_status"])
    return Response({"fee_status": prod.fee_status})

def confirm_fee(request):
    user = request.user
    if not (user.is_superuser or user.role in ("AD", "MA", "CA")):
        return Response({"detail": "Only Kukohwa Admin can confirm platform fees."}, status=status.HTTP_403_FORBIDDEN)
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    r_txns = SavingsTransaction.objects.filter(account__product=prod, transaction_type="deposit", status="confirmed", round_number=prod.current_round)
    round_pool = sum((t.amount for t in r_txns), Decimal("0.00"))
    round_fee = (round_pool * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
    with transaction.atomic():
        prod.fee_status = "paid"
        prod.save(update_fields=["fee_status"])
        acc = SavingsAccount.objects.filter(product=prod).first()
        if acc and round_fee > Decimal("0.00"):
            SavingsTransaction.objects.create(
                account=acc,
                transaction_type="commission",
                amount=round_fee,
                round_number=prod.current_round,
                payment_method="Kukohwa Fee",
                external_reference=prod.fee_reference or f"FEE-R{prod.current_round}",
                narration=f"Kukohwa Platform Fee — {prod.name} (Round {prod.current_round})",
                status="confirmed",
                performed_by=user,
            )
    return Response({"fee_status": prod.fee_status})

def delete_circle(request):
    user = request.user
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
        return Response({"detail": "Only the Circle Treasurer can delete this circle."}, status=status.HTTP_403_FORBIDDEN)
    RoundPayout.objects.filter(product=prod).delete()
    SavingsTransaction.objects.filter(account__product=prod).delete()
    SavingsAccount.objects.filter(product=prod).delete()
    prod.delete()
    return Response({"detail": "Circle deleted."})

def remove_member(request):
    user = request.user
    acc = get_object_or_404(SavingsAccount, account_number=request.data.get("account_number"))
    prod = acc.product
    if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
        return Response({"detail": "Only Circle Treasurer can remove members."}, status=status.HTTP_403_FORBIDDEN)
    SavingsTransaction.objects.filter(account=acc, status="pending").delete()
    acc.membership_status = "removed"
    acc.save(update_fields=["membership_status"])
    return Response({"detail": "Member removed."})

def review_member(request):
    user = request.user
    acc = get_object_or_404(SavingsAccount, account_number=request.data.get("account_number"))
    prod = acc.product
    if prod.created_by_id != user.id:
        return Response({"detail": "Only Treasurer or Circle Advisor can approve join requests."}, status=status.HTTP_403_FORBIDDEN)
    if acc.member.email == user.email:
        return Response({"detail": "You cannot approve your own join request."}, status=status.HTTP_403_FORBIDDEN)
    if request.data.get("decision") == "approve":
        active_count = SavingsAccount.objects.filter(product=prod, membership_status="active").count()
        acc.membership_status = "active"
        acc.payout_position = active_count + 1
        acc.save(update_fields=["membership_status", "payout_position"])
        return Response({"status": "active"})
    acc.membership_status = "declined"
    acc.save(update_fields=["membership_status"])
    return Response({"status": "declined"})

def dismiss_removed(request):
    member = getattr(request.user, "member", None)
    if not member:
        from members.models import Member
        member = Member.objects.filter(email=request.user.email).first()
    accs = SavingsAccount.objects.filter(member=member, product_id=request.data.get("circle_id"), membership_status__in=("removed", "declined"))
    SavingsTransaction.objects.filter(account__in=accs).delete()
    accs.delete()
    return Response({"status": "dismissed"})

def end_circle(request):
    user = request.user
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    if prod.created_by_id != user.id and not (user.is_superuser or user.role in ("AD", "MA")):
        return Response({"detail": "Only the Circle Treasurer can end this circle."}, status=status.HTTP_403_FORBIDDEN)
    r_txns = SavingsTransaction.objects.filter(account__product=prod, transaction_type="deposit", status="confirmed", round_number=prod.current_round)
    gross = sum((t.amount for t in r_txns), Decimal("0.00"))
    fee = (gross * prod.commission_rate / Decimal("100")).quantize(Decimal("0.01"))
    if fee > Decimal("0.00") and prod.fee_status != "paid":
        return Response({"detail": f"Kukohwa {prod.commission_rate}% fee (US${fee:.2f}) must be paid and confirmed before ending this circle."}, status=status.HTTP_400_BAD_REQUEST)
    prod.is_active = False
    prod.save(update_fields=["is_active"])
    return Response({"status": "completed"})

def leave_completed(request):
    prod = get_object_or_404(SavingsProduct, id=request.data.get("circle_id"))
    if prod.is_active:
        return Response({"detail": "Cannot remove an active circle. Wait until the Treasurer ends it."}, status=status.HTTP_400_BAD_REQUEST)
    member = getattr(request.user, "member", None)
    if not member:
        from members.models import Member
        member = Member.objects.filter(email=request.user.email).first()
    SavingsAccount.objects.filter(member=member, product=prod).update(membership_status="archived")
    return Response({"status": "archived"})

def get_circle_history(request, member):
    user = request.user
    acc_ids = set(SavingsAccount.objects.filter(member=member).values_list("product_id", flat=True))
    own_ids = set(SavingsProduct.objects.filter(created_by=user).values_list("id", flat=True))
    items = []
    for prod in SavingsProduct.objects.filter(id__in=(acc_ids | own_ids)).order_by("-created_at"):
        all_accs = list(SavingsAccount.objects.filter(product=prod).select_related("member").order_by("payout_position", "opened_at"))
        my_acc = next((x for x in all_accs if x.member_id == member.id), None)
        is_tr = bool(prod.created_by_id == user.id)
        txns = list(SavingsTransaction.objects.filter(account__product=prod, transaction_type="deposit", status="confirmed").select_related("account__member").order_by("-created_at"))
        pays = list(RoundPayout.objects.filter(product=prod).select_related("recipient").order_by("-disbursed_at"))
        v_txns = txns if is_tr else [t for t in txns if my_acc and t.account_id == my_acc.id]
        v_pays = pays if is_tr else [rp for rp in pays if rp.recipient_id == member.id]
        st = "Completed" if not prod.is_active else ("Removed" if (my_acc and my_acc.membership_status == "removed" and not is_tr) else "Open")
        items.append({
            "id": prod.id, "name": prod.name, "circle_type": prod.circle_type, "invite_code": prod.invite_code, "created_at": prod.created_at, "status": st, "is_treasurer": is_tr,
            "members": [{"name": f"{x.member.first_name} {x.member.last_name}".strip(), "membership_number": x.member.membership_number} for x in all_accs if x.membership_status in ("active", "archived")] if is_tr else [],
            "contributions": [{"id": t.id, "member_name": f"{t.account.member.first_name} {t.account.member.last_name}".strip(), "amount": str(t.amount), "payment_method": t.payment_method, "external_reference": t.external_reference, "created_at": t.created_at} for t in v_txns],
            "payouts": [{"id": rp.id, "round_number": rp.round_number, "recipient_name": f"{rp.recipient.first_name} {rp.recipient.last_name}".strip(), "net_amount": str(rp.net_amount), "disbursed_at": rp.disbursed_at} for rp in v_pays],
        })
    return Response({"history": items})
