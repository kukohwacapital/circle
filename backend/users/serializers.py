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
        read_only_fields = ["role"]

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
        last_name = validated_data.pop("last_name", "") or "Member"
        phone_number = validated_data.pop("phone_number", "") or "0000000000"
        password = validated_data.pop("password")
        if not validated_data.get("username"):
            validated_data["username"] = validated_data["email"]
        validated_data["role"] = User.MEMBER
        member = Member.objects.create(
            first_name=first_name,
            middle_name="-",
            last_name=last_name,
            national_id=f"ID-{uuid.uuid4().hex[:10].upper()}",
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
