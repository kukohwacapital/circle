from django.db import models, transaction


def generate_account_number():
    last = SavingsAccount.objects.order_by("-id").first()
    next_id = (last.id + 1) if last else 1
    return f"SA{next_id:08d}"


class SavingsProduct(models.Model):
    """
        This models id used to create account types e.g fixed account, current account
    """
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=20, unique=True)

    minimum_balance = models.DecimalField(
        max_digits=12, decimal_places=2, default=0)
    interest_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=0)

    withdrawal_fee = models.DecimalField(
        max_digits=12, decimal_places=2, default=0)
    allows_withdrawals = models.BooleanField(default=True)

    is_active = models.BooleanField(default=True)

    invite_code = models.CharField(max_length=16, unique=True, blank=True, null=True)
    created_by = models.ForeignKey("users.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="created_circles")
    target_contribution = models.DecimalField(max_digits=12, decimal_places=2, default=50)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=2.00)
    circle_type = models.CharField(max_length=20, default="rotating")
    current_round = models.PositiveIntegerField(default=1)
    fee_status = models.CharField(max_length=20, default="unpaid")
    fee_reference = models.CharField(max_length=100, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class SavingsAccount(models.Model):
    member = models.ForeignKey(
        "members.Member",
        on_delete=models.CASCADE,
        related_name="accounts"
    )

    product = models.ForeignKey(
        SavingsProduct,
        on_delete=models.PROTECT
    )

    account_number = models.CharField(
        max_length=20,
        unique=True,
        editable=False,
        db_index=True
    )

    balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    is_active = models.BooleanField(default=True)
    payout_position = models.PositiveIntegerField(default=1)
    has_received_payout = models.BooleanField(default=False)
    membership_status = models.CharField(max_length=20, default="active")
    opened_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.account_number:
            with transaction.atomic():
                self.account_number = generate_account_number()
        super().save(*args, **kwargs)

    class Meta:
        unique_together = ("member", "product")

    def __str__(self):
        return f"{self.account_number} - {self.member}"


class SavingsTransaction(models.Model):
    DEPOSIT = "deposit"
    WITHDRAWAL = "withdrawal"
    INTEREST = "interest"
    ADJUSTMENT = "adjustment"

    TRANSACTION_TYPES = [
        (DEPOSIT, "Deposit"),
        (WITHDRAWAL, "Withdrawal"),
        (INTEREST, "Interest"),
        (ADJUSTMENT, "Adjustment"),
    ]

    account = models.ForeignKey(
        SavingsAccount,
        on_delete=models.PROTECT,
        related_name="transactions"
    )

    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPES
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    reference = models.CharField(
        max_length=50,
        unique=True,
        db_index=True
    )

    narration = models.TextField(blank=True)

    performed_by = models.ForeignKey(
        "users.User",
        on_delete=models.PROTECT
    )

    status = models.CharField(max_length=20, default="confirmed")
    payment_method = models.CharField(max_length=30, default="EcoCash")
    external_reference = models.CharField(max_length=100, blank=True, default="")
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    round_number = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.transaction_type} - {self.amount}"


class RoundPayout(models.Model):
    product = models.ForeignKey(SavingsProduct, on_delete=models.CASCADE, related_name="round_payouts")
    round_number = models.PositiveIntegerField()
    recipient = models.ForeignKey("members.Member", on_delete=models.PROTECT)
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    fee_amount = models.DecimalField(max_digits=12, decimal_places=2)
    net_amount = models.DecimalField(max_digits=12, decimal_places=2)
    payout_reference = models.CharField(max_length=100, blank=True, default="")
    disbursed_by = models.ForeignKey("users.User", on_delete=models.SET_NULL, null=True, blank=True)
    disbursed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-round_number", "-disbursed_at"]
