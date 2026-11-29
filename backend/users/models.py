from django.contrib.auth.models import AbstractUser
from django.db import models
from .managers import UserManager


class User(AbstractUser):
    ADMIN = "AD"
    MANAGER = "MA"
    OPERATION = "OP"
    FINANCE = "FI"
    LOAN = "LO"
    ACCOUNTANT = "AC"
    ADVISOR = "CA"
    MEMBER = "ME"

    ROLE_CHOICES = (
        (ADMIN, 'Admin'),
        (MANAGER, 'Manager'),
        (OPERATION, 'Operation Manager'),
        (FINANCE, 'Finance Officer'),
        (LOAN, 'Loan Officer'),
        (ACCOUNTANT, 'Accountant'),
        (ADVISOR, 'Circle Advisor'),
        (MEMBER, 'Member'),
    )

    email = models.EmailField(unique=True)
    role = models.CharField(
        max_length=2,
        choices=ROLE_CHOICES,
        default=MEMBER
    )
    profile_image = models.ImageField(
        upload_to='users',
        blank=True,
        null=True
    )

    member = models.OneToOneField('members.Member', on_delete=models.SET_NULL, null=True, blank=True, related_name='user_account')

    USERNAME_FIELD = 'email'   #  login with email
    REQUIRED_FIELDS = ['username']  #  still required for superuser

    def __str__(self):
        return self.email

    objects = UserManager()
