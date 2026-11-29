from django.shortcuts import render
from django.shortcuts import get_object_or_404
from rest_framework import viewsets,  mixins
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import Member
from .serializers import KYCDocumentSerializer, MemberSerializer
from users.permissions import HasMemberAccess


# class MemberViewSet(viewsets.ViewSet):
#     """
#     A ViewSet for listing and retrieving members information
#     """
#     permission_classes = [IsAuthenticated]
#     # lookup_field = "id"

#     def list(self, request):
#         queryset = Member.objects.all()
#         serializer = MemberSerializer(queryset, many=True)
#         return Response(serializer.data)

#     def retrieve(self, request, pk=None):
#         queryset = Member.objects.all().prefetch_related('next_of_kin')
#         member = get_object_or_404(queryset, pk=pk)
#         serializer = MemberSerializer(member)
#         return Response(serializer.data)

class MemberViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet
):
    queryset = Member.objects.all().prefetch_related("next_of_kin")
    serializer_class = MemberSerializer
    permission_classes = [HasMemberAccess]
    lookup_field = "membership_number"

    def upload_kyc_document(self, request, membership_number=None):
        """Upload one KYC document using multipart form data."""
        member = self.get_object()
        serializer = KYCDocumentSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(member=member)
        return Response(serializer.data, status=201)

from django.contrib.auth import get_user_model
from rest_framework.response import Response
from rest_framework import status

_orig_destroy = MemberViewSet.destroy if hasattr(MemberViewSet, "destroy") else None
def _custom_member_destroy(self, request, *args, **kwargs):
    if not (request.user.is_superuser or getattr(request.user, "role", "") in ("AD", "MA")):
        return Response({"detail": "Only Admin can delete members."}, status=status.HTTP_403_FORBIDDEN)
    member = self.get_object()
    User = get_user_model()
    User.objects.filter(member=member).delete()
    User.objects.filter(email=member.email, is_superuser=False).delete()
    member.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
MemberViewSet.destroy = _custom_member_destroy

from rest_framework.decorators import action
@action(detail=True, methods=["post"])
def remove_profile(self, request, *args, **kwargs):
    if not (request.user.is_superuser or getattr(request.user, "role", "") in ("AD", "MA")):
        return Response({"detail": "Only Admin can delete members."}, status=status.HTTP_403_FORBIDDEN)
    from accounts.models import SavingsAccount, SavingsTransaction, RoundPayout
    member = self.get_object()
    RoundPayout.objects.filter(recipient=member).delete()
    SavingsTransaction.objects.filter(account__member=member).delete()
    SavingsAccount.objects.filter(member=member).delete()
    User = get_user_model()
    User.objects.filter(member=member).delete()
    User.objects.filter(email=member.email, is_superuser=False).delete()
    member.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
MemberViewSet.remove_profile = remove_profile

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def force_delete_member(request, membership_number):
    if not (request.user.is_superuser or getattr(request.user, "role", "") in ("AD", "MA")):
        return Response({"detail": "Only Admin can delete members."}, status=status.HTTP_403_FORBIDDEN)
    from accounts.models import SavingsAccount, SavingsTransaction, RoundPayout
    member = Member.objects.filter(membership_number=membership_number).first()
    if not member:
        return Response({"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND)
    if _is_admin_member(member):
        return Response({"detail": "Admin accounts cannot be paused or deleted."}, status=status.HTTP_403_FORBIDDEN)
    RoundPayout.objects.filter(recipient=member).delete()
    SavingsTransaction.objects.filter(account__member=member).delete()
    SavingsAccount.objects.filter(member=member).delete()
    User = get_user_model()
    User.objects.filter(member=member).delete()
    User.objects.filter(email=member.email, is_superuser=False).delete()
    member.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def toggle_pause_member(request, membership_number):
    if not (request.user.is_superuser or getattr(request.user, "role", "") in ("AD", "MA", "CA")):
        return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
    member = Member.objects.filter(membership_number=membership_number).first()
    if not member:
        return Response({"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND)
    if _is_admin_member(member):
        return Response({"detail": "Admin accounts cannot be paused or deleted."}, status=status.HTTP_403_FORBIDDEN)
    member.status = "Active" if member.status == "Paused" else "Paused"
    member.save(update_fields=["status"])
    return Response({"status": member.status})

def _is_admin_member(member):
    User = get_user_model()
    return User.objects.filter(member=member, is_superuser=True).exists() or User.objects.filter(member=member, role="AD").exists() or User.objects.filter(email=member.email, is_superuser=True).exists() or User.objects.filter(email=member.email, role="AD").exists()
