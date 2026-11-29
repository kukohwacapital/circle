from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.validators import UniqueValidator

# from .models import Profile
User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "role", "profile_image", "username"]
        read_only_fields = []

# class UserProfileSerializer(serializers.ModelSerializer):
#     role_display = serializers.SerializerMethodField()

#     class Meta:
#         model = Profile
#         fields = ['role_display', 'profile_image']

#     def get_role_display(self, obj):
#         return obj.get_role_display()


# class UserSerializer(serializers.HyperlinkedModelSerializer):
#     profile = UserProfileSerializer()

#     class Meta:
#         model = User
#         fields = ['username', 'email', 'profile']

#     def create(self, validated_data):
#         profile = validated_data.pop('profile')
#         return User.objects.create(profile=Profile.objects.create(**profile), **validated_data)

#     def update(self, instance, validated_data):
#         instance.username = validated_data.get("username", instance.username)
#         instance.email = validated_data.get("email", instance.email)
#         instance.save()

#         if "profile" in validated_data:
#             instance.profile.profile_image = validated_data["profile"].get(
#                 "profile_image", instance.profile.profile_image)
#             instance.profile.role = validated_data["profile"].get(
#                 "role", instance.profile.role)
#             instance.profile.save()
#         return instance


import uuid, datetime as dt
from rest_framework import serializers
from django.contrib.auth import get_user_model
from members.models import Member

User = get_user_model()

class RegisterSerializer(serializers.ModelSerializer):
    confirm_password = serializers.CharField(write_only=True)
    national_id = serializers.CharField(required=True)
    phone_number = serializers.CharField(required=True)
    residential_address = serializers.CharField(required=True)

    class Meta:
        model = User
        fields = ["username", "email", "password", "confirm_password", "first_name", "last_name", "national_id", "phone_number", "residential_address"]
        extra_kwargs = {"password": {"write_only": True}, "first_name": {"required": False}, "last_name": {"required": False}}

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("confirm_password"):
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        nid = attrs["national_id"].strip().upper()
        if Member.objects.filter(national_id__iexact=nid).exists():
            raise serializers.ValidationError({"national_id": "This National ID is already registered."})
        attrs["national_id"] = nid
        return attrs

    def create(self, validated_data):
        nid = validated_data.pop("national_id")
        phone = validated_data.pop("phone_number").strip()
        address = validated_data.pop("residential_address").strip()
        email_prefix = validated_data.get("email", "").split("@")[0]
        first_name = (validated_data.pop("first_name", "") or validated_data.get("username", "") or email_prefix).strip()
        last_name = (validated_data.pop("last_name", "") or "").strip()
        user = User.objects.create_user(first_name=first_name, last_name=last_name, **validated_data)
        member = Member.objects.filter(email=user.email).first()
        if not member:
            member = Member.objects.create(
                first_name=first_name, middle_name="-", last_name=last_name or "-",
                national_id=nid, phone_number=phone, residential_address=address,
                email=user.email, date_of_birth=dt.date(1995, 1, 1), kra_pin="N/A",
                country="Zimbabwe", county="Harare", city="Harare",
            )
        user.member = member
        user.save(update_fields=["member"])
        return user


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "role", "profile_image", "username"]
        read_only_fields = []

# class UserProfileSerializer(serializers.ModelSerializer):
#     role_display = serializers.SerializerMethodField()

#     class Meta:
#         model = Profile
#         fields = ['role_display', 'profile_image']

#     def get_role_display(self, obj):
#         return obj.get_role_display()


# class UserSerializer(serializers.HyperlinkedModelSerializer):
#     profile = UserProfileSerializer()

#     class Meta:
#         model = User
#         fields = ['username', 'email', 'profile']

#     def create(self, validated_data):
#         profile = validated_data.pop('profile')
#         return User.objects.create(profile=Profile.objects.create(**profile), **validated_data)

#     def update(self, instance, validated_data):
#         instance.username = validated_data.get("username", instance.username)
#         instance.email = validated_data.get("email", instance.email)
#         instance.save()

#         if "profile" in validated_data:
#             instance.profile.profile_image = validated_data["profile"].get(
#                 "profile_image", instance.profile.profile_image)
#             instance.profile.role = validated_data["profile"].get(
#                 "role", instance.profile.role)
#             instance.profile.save()
#         return instance


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, required=False)
    first_name = serializers.CharField(write_only=True, required=False, default="")
    last_name = serializers.CharField(write_only=True, required=False, default="")
    phone_number = serializers.CharField(write_only=True, required=False, default="")

    class Meta:
        model = User
        fields = ('username', 'role', 'email', 'password', 'confirm_password', 'first_name', 'last_name', 'phone_number')
        extra_kwargs = {'username': {'required': False}, 'role': {'required': False}}

    def validate(self, attrs):
        cp = attrs.get('confirm_password')
        if cp and attrs['password'] != cp:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attrs

    def create(self, validated_data):
        from members.models import Member
        import datetime, uuid
        validated_data.pop("confirm_password", None)
        first_name = validated_data.pop("first_name", "") or validated_data.get("username", "") or validated_data.get("email", "").split("@")[0][0]
        last_name = validated_data.pop("last_name", "")
        phone_number = validated_data.pop("phone_number", "") or "0000000000"
        password = validated_data.pop("password")
        if not validated_data.get("username"):
            validated_data["username"] = validated_data["email"]
        validated_data["role"] = User.MEMBER
        member = Member.objects.create(
            first_name=first_name,
            middle_name="-",
            last_name=last_name,
            national_id=(request.data.get("national_id") or validated_data.get("national_id") or f"ID-{uuid.uuid4().hex[:10].upper()}"),
            phone_number=phone_number,
            email=validated_data["email"],
            date_of_birth=datetime.date(1995, 1, 1),
            kra_pin="N/A",
            country="Zimbabwe",
            county="Harare",
            city="Harare",
        )
        user = User.objects.create_user(password=password, member=member, **validated_data)
        return user


class PasswordResetTRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(
        min_length=8,
        validators=[validate_password],
        write_only=True
    )


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(
        min_length=8,
        validators=[validate_password],
        write_only=True,
    )

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value


# class ProfileSerializer(serializers.ModelSerializer):
#     user = UserSerializer()
#     role_display = serializers.SerializerMethodField()

#     class Meta:
#         model = Profile
#         fields = ('user', 'role_display', 'profile_image')

#     def get_role_display(self, obj):
#         return obj.get_role_display()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        member = getattr(self.user, "member", None)
        if member and getattr(member, "status", "") in ("Paused", "Suspended"):
            raise serializers.ValidationError({"detail": "Your account has been paused. Please contact support or a Circle Advisor for assistance."})
        return data
